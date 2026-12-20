package handlers

import (
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"

	"finguard/internal/database"
	"finguard/internal/models"

	"github.com/jackc/pgx/v5"
	"golang.org/x/crypto/bcrypt"
)

type adminUser struct {
	ID        int       `json:"id"`
	FirstName string    `json:"first_name"`
	LastName  string    `json:"last_name"`
	Email     string    `json:"email"`
	Role      string    `json:"role"`
	CreatedAt time.Time `json:"created_at"`
}

func HandleListAdminUsers(w http.ResponseWriter, r *http.Request) {
	rows, err := database.Pool.Query(r.Context(),
		`SELECT id, COALESCE(first_name,''), COALESCE(last_name,''), email, role::text, created_at
		 FROM users ORDER BY created_at DESC, id DESC`)
	if err != nil {
		http.Error(w, "could not load users", http.StatusInternalServerError)
		return
	}
	defer rows.Close()
	users := make([]adminUser, 0)
	for rows.Next() {
		var user adminUser
		if err := rows.Scan(&user.ID, &user.FirstName, &user.LastName, &user.Email, &user.Role, &user.CreatedAt); err != nil {
			http.Error(w, "could not load users", http.StatusInternalServerError)
			return
		}
		users = append(users, user)
	}
	if rows.Err() != nil {
		http.Error(w, "could not load users", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, users)
}

type adminUserRequest struct {
	FirstName string      `json:"first_name"`
	LastName  string      `json:"last_name"`
	Email     string      `json:"email"`
	Password  string      `json:"password"`
	Role      models.Role `json:"role"`
}

func validRole(role models.Role) bool {
	return role == models.RoleAdmin || role == models.RoleAnalyst
}

func HandleUpdateAdminUserRole(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.Atoi(r.PathValue("id"))
	if err != nil || id < 1 {
		http.Error(w, "invalid user id", http.StatusBadRequest)
		return
	}

	var input struct {
		Role models.Role `json:"role"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}
	if !validRole(input.Role) {
		http.Error(w, "role must be ANALYST or ADMIN", http.StatusBadRequest)
		return
	}
	if id == adminActorID(r) && input.Role != models.RoleAdmin {
		http.Error(w, "cannot change your own administrator role", http.StatusForbidden)
		return
	}

	var user adminUser
	err = database.Pool.QueryRow(r.Context(),
		`UPDATE users SET role=$1, updated_at=NOW()
		 WHERE id=$2
		 RETURNING id, COALESCE(first_name,''), COALESCE(last_name,''), email, role::text, created_at`,
		input.Role, id,
	).Scan(&user.ID, &user.FirstName, &user.LastName, &user.Email, &user.Role, &user.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		http.Error(w, "user not found", http.StatusNotFound)
		return
	}
	if err != nil {
		http.Error(w, "could not update user role", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, user)
}

func HandleCreateAdminUser(w http.ResponseWriter, r *http.Request) {
	var input adminUserRequest
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}
	input.Email = strings.TrimSpace(strings.ToLower(input.Email))
	if input.Email == "" || len(input.Password) < 8 || !validRole(input.Role) {
		http.Error(w, "email, password (at least 8 characters), and valid role are required", http.StatusBadRequest)
		return
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(input.Password), bcrypt.DefaultCost)
	if err != nil {
		http.Error(w, "could not hash password", http.StatusInternalServerError)
		return
	}
	var user adminUser
	err = database.Pool.QueryRow(r.Context(),
		`INSERT INTO users (first_name, last_name, email, password_hash, role)
		 VALUES ($1,$2,$3,$4,$5)
		 RETURNING id, COALESCE(first_name,''), COALESCE(last_name,''), email, role::text, created_at`,
		strings.TrimSpace(input.FirstName), strings.TrimSpace(input.LastName), input.Email, string(hash), input.Role,
	).Scan(&user.ID, &user.FirstName, &user.LastName, &user.Email, &user.Role, &user.CreatedAt)
	if err != nil {
		http.Error(w, "could not create user", http.StatusConflict)
		return
	}
	writeJSON(w, http.StatusCreated, user)
}

func HandleUpdateAdminUser(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.Atoi(r.PathValue("id"))
	if err != nil || id < 1 {
		http.Error(w, "invalid user id", http.StatusBadRequest)
		return
	}
	var input adminUserRequest
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}
	input.Email = strings.TrimSpace(strings.ToLower(input.Email))
	if input.Email == "" || !validRole(input.Role) {
		http.Error(w, "email and valid role are required", http.StatusBadRequest)
		return
	}
	if id == adminActorID(r) && input.Role != models.RoleAdmin {
		http.Error(w, "cannot change your own administrator role", http.StatusForbidden)
		return
	}
	passwordHash := ""
	if input.Password != "" {
		if len(input.Password) < 8 {
			http.Error(w, "password must be at least 8 characters", http.StatusBadRequest)
			return
		}
		hash, err := bcrypt.GenerateFromPassword([]byte(input.Password), bcrypt.DefaultCost)
		if err != nil {
			http.Error(w, "could not hash password", http.StatusInternalServerError)
			return
		}
		passwordHash = string(hash)
	}
	var user adminUser
	err = database.Pool.QueryRow(r.Context(),
		`UPDATE users SET first_name=$1, last_name=$2, email=$3, role=$4,
		 password_hash=CASE WHEN $5 <> '' THEN $5 ELSE password_hash END, updated_at=NOW()
		 WHERE id=$6
		 RETURNING id, COALESCE(first_name,''), COALESCE(last_name,''), email, role::text, created_at`,
		strings.TrimSpace(input.FirstName), strings.TrimSpace(input.LastName), input.Email, input.Role, passwordHash, id,
	).Scan(&user.ID, &user.FirstName, &user.LastName, &user.Email, &user.Role, &user.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		http.Error(w, "user not found", http.StatusNotFound)
		return
	}
	if err != nil {
		http.Error(w, "could not update user", http.StatusConflict)
		return
	}
	writeJSON(w, http.StatusOK, user)
}

func HandleDeleteAdminUser(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.Atoi(r.PathValue("id"))
	if err != nil || id < 1 {
		http.Error(w, "invalid user id", http.StatusBadRequest)
		return
	}
	if id == adminActorID(r) {
		http.Error(w, "cannot delete your own account", http.StatusForbidden)
		return
	}
	result, err := database.Pool.Exec(r.Context(), "DELETE FROM users WHERE id=$1", id)
	if err != nil {
		http.Error(w, "could not delete user", http.StatusInternalServerError)
		return
	}
	if result.RowsAffected() == 0 {
		http.Error(w, "user not found", http.StatusNotFound)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func HandleListRiskRules(w http.ResponseWriter, r *http.Request) {
	rows, err := database.Pool.Query(r.Context(),
		`SELECT id, name, description, condition_type, threshold, match_value, score, enabled, created_at, updated_at
		 FROM risk_rules ORDER BY id`)
	if err != nil {
		http.Error(w, "could not load risk rules", http.StatusInternalServerError)
		return
	}
	defer rows.Close()
	rules := make([]map[string]any, 0)
	for rows.Next() {
		var id, score int
		var name, description, conditionType, matchValue string
		var threshold float64
		var enabled bool
		var createdAt, updatedAt time.Time
		if err := rows.Scan(&id, &name, &description, &conditionType, &threshold, &matchValue, &score, &enabled, &createdAt, &updatedAt); err != nil {
			http.Error(w, "could not load risk rules", http.StatusInternalServerError)
			return
		}
		rules = append(rules, map[string]any{
			"id": id, "name": name, "description": description, "condition_type": conditionType,
			"threshold": threshold, "match_value": matchValue, "score": score, "enabled": enabled,
			"created_at": createdAt, "updated_at": updatedAt,
		})
	}
	if rows.Err() != nil {
		http.Error(w, "could not load risk rules", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, rules)
}

type riskRuleRequest struct {
	Name          string  `json:"name"`
	Description   string  `json:"description"`
	ConditionType string  `json:"condition_type"`
	Threshold     float64 `json:"threshold"`
	MatchValue    string  `json:"match_value"`
	Score         int     `json:"score"`
	Enabled       *bool   `json:"enabled"`
}

type riskRuleUpdateRequest struct {
	Name          *string  `json:"name"`
	Description   *string  `json:"description"`
	ConditionType *string  `json:"condition_type"`
	Threshold     *float64 `json:"threshold"`
	MatchValue    *string  `json:"match_value"`
	Score         *int     `json:"score"`
	Enabled       *bool    `json:"enabled"`
}

func normalizeRiskRule(input *riskRuleRequest) error {
	input.Name = strings.TrimSpace(input.Name)
	input.ConditionType = strings.ToUpper(strings.TrimSpace(input.ConditionType))
	if input.ConditionType == "" {
		input.ConditionType = "AMOUNT_GT"
	}
	switch input.ConditionType {
	case "AMOUNT_GT", "AMOUNT_GTE", "CATEGORY", "LOCATION", "IP_ADDRESS":
	default:
		return errors.New("unsupported condition_type")
	}
	if input.Name == "" || input.Threshold < 0 || input.Score < 0 || input.Score > 100 {
		return errors.New("name, non-negative threshold, and score between 0 and 100 are required")
	}
	if input.Enabled == nil {
		enabled := true
		input.Enabled = &enabled
	}
	return nil
}

func HandleCreateRiskRule(w http.ResponseWriter, r *http.Request) {
	var input riskRuleRequest
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}
	if err := normalizeRiskRule(&input); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	var id int
	var createdAt, updatedAt time.Time
	err := database.Pool.QueryRow(r.Context(),
		`INSERT INTO risk_rules (name, description, condition_type, threshold, match_value, score, enabled)
		 VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, created_at, updated_at`,
		input.Name, input.Description, input.ConditionType, input.Threshold, input.MatchValue, input.Score, *input.Enabled,
	).Scan(&id, &createdAt, &updatedAt)
	if err != nil {
		http.Error(w, "could not create risk rule", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{
		"id": id, "name": input.Name, "description": input.Description, "condition_type": input.ConditionType,
		"threshold": input.Threshold, "match_value": input.MatchValue, "score": input.Score,
		"enabled": *input.Enabled, "created_at": createdAt, "updated_at": updatedAt,
	})
}

func HandleUpdateRiskRule(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.Atoi(r.PathValue("id"))
	if err != nil || id < 1 {
		http.Error(w, "invalid risk rule id", http.StatusBadRequest)
		return
	}
	var input riskRuleUpdateRequest
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}
	if input.Name == nil && input.Description == nil && input.ConditionType == nil && input.Threshold == nil && input.MatchValue == nil && input.Score == nil && input.Enabled == nil {
		http.Error(w, "provide at least one rule field", http.StatusBadRequest)
		return
	}
	if input.Name != nil {
		trimmedName := strings.TrimSpace(*input.Name)
		if trimmedName == "" {
			http.Error(w, "name is required", http.StatusBadRequest)
			return
		}
		input.Name = &trimmedName
	}
	if input.ConditionType != nil {
		conditionType := strings.ToUpper(strings.TrimSpace(*input.ConditionType))
		switch conditionType {
		case "AMOUNT_GT", "AMOUNT_GTE", "CATEGORY", "LOCATION", "IP_ADDRESS":
			input.ConditionType = &conditionType
		default:
			http.Error(w, "unsupported condition_type", http.StatusBadRequest)
			return
		}
	}
	if input.Threshold != nil && *input.Threshold < 0 {
		http.Error(w, "threshold must be non-negative", http.StatusBadRequest)
		return
	}
	if input.Score != nil && (*input.Score < 0 || *input.Score > 100) {
		http.Error(w, "score must be between 0 and 100", http.StatusBadRequest)
		return
	}
	var result map[string]any
	var name, description, conditionType, matchValue string
	var threshold float64
	var score int
	var enabled bool
	var createdAt, updatedAt time.Time
	err = database.Pool.QueryRow(r.Context(),
		`UPDATE risk_rules SET name=COALESCE($1, name), description=COALESCE($2, description),
		 condition_type=COALESCE($3, condition_type), threshold=COALESCE($4, threshold),
		 match_value=COALESCE($5, match_value), score=COALESCE($6, score),
		 enabled=COALESCE($7, enabled), updated_at=NOW() WHERE id=$8
		 RETURNING id, name, description, condition_type, threshold, match_value, score, enabled, created_at, updated_at`,
		input.Name, input.Description, input.ConditionType, input.Threshold, input.MatchValue, input.Score, input.Enabled, id,
	).Scan(&id, &name, &description, &conditionType, &threshold, &matchValue, &score, &enabled, &createdAt, &updatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		http.Error(w, "risk rule not found", http.StatusNotFound)
		return
	}
	if err != nil {
		http.Error(w, "could not update risk rule", http.StatusInternalServerError)
		return
	}
	result = map[string]any{
		"id": id, "name": name, "description": description, "condition_type": conditionType,
		"threshold": threshold, "match_value": matchValue, "score": score, "enabled": enabled,
		"created_at": createdAt, "updated_at": updatedAt,
	}
	writeJSON(w, http.StatusOK, result)
}

func HandleDeleteRiskRule(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.Atoi(r.PathValue("id"))
	if err != nil || id < 1 {
		http.Error(w, "invalid risk rule id", http.StatusBadRequest)
		return
	}
	result, err := database.Pool.Exec(r.Context(), "DELETE FROM risk_rules WHERE id=$1", id)
	if err != nil {
		http.Error(w, "could not delete risk rule", http.StatusInternalServerError)
		return
	}
	if result.RowsAffected() == 0 {
		http.Error(w, "risk rule not found", http.StatusNotFound)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

type blacklistRequest struct {
	EntityType  string `json:"entity_type"`
	EntityValue string `json:"entity_value"`
	Reason      string `json:"reason"`
	AddedBy     string `json:"added_by"`
}

func HandleListBlacklist(w http.ResponseWriter, r *http.Request) {
	rows, err := database.Pool.Query(r.Context(), `SELECT id, entity_type, entity_value, reason, added_by, created_at FROM blacklist ORDER BY created_at DESC, id DESC`)
	if err != nil {
		http.Error(w, "could not load blacklist", http.StatusInternalServerError)
		return
	}
	defer rows.Close()
	entries := make([]map[string]any, 0)
	for rows.Next() {
		var id int
		var entityType, entityValue, reason, addedBy string
		var createdAt time.Time
		if err := rows.Scan(&id, &entityType, &entityValue, &reason, &addedBy, &createdAt); err != nil {
			http.Error(w, "could not read blacklist", http.StatusInternalServerError)
			return
		}
		entries = append(entries, map[string]any{"id": id, "entity_type": entityType, "entity_value": entityValue, "reason": reason, "added_by": addedBy, "created_at": createdAt})
	}
	if err := rows.Err(); err != nil {
		http.Error(w, "could not read blacklist", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, entries)
}

func HandleCreateBlacklist(w http.ResponseWriter, r *http.Request) {
	var input blacklistRequest
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}
	input.EntityType = strings.ToUpper(strings.TrimSpace(input.EntityType))
	input.EntityValue = strings.TrimSpace(input.EntityValue)
	input.Reason = strings.TrimSpace(input.Reason)
	input.AddedBy = strings.TrimSpace(input.AddedBy)
	if input.AddedBy == "" {
		input.AddedBy = "admin"
	}
	if input.EntityType != "CARD" && input.EntityType != "MERCHANT" && input.EntityType != "IP_ADDRESS" {
		http.Error(w, "invalid entity_type", http.StatusBadRequest)
		return
	}
	if input.EntityValue == "" {
		http.Error(w, "entity_value is required", http.StatusBadRequest)
		return
	}
	if input.EntityType == "CARD" {
		if len(input.EntityValue) != 4 {
			http.Error(w, "CARD values must contain exactly four digits", http.StatusBadRequest)
			return
		}
		for _, digit := range input.EntityValue {
			if digit < '0' || digit > '9' {
				http.Error(w, "CARD values must contain exactly four digits", http.StatusBadRequest)
				return
			}
		}
	}
	var id int
	var createdAt time.Time
	err := database.Pool.QueryRow(r.Context(), `INSERT INTO blacklist (entity_type, entity_value, reason, added_by) VALUES ($1,$2,$3,$4) RETURNING id, created_at`, input.EntityType, input.EntityValue, input.Reason, input.AddedBy).Scan(&id, &createdAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			http.Error(w, "could not create blacklist entry", http.StatusInternalServerError)
			return
		}
		if strings.Contains(err.Error(), "duplicate") {
			http.Error(w, "this entity is already blacklisted", http.StatusConflict)
			return
		}
		http.Error(w, "could not create blacklist entry", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"id": id, "entity_type": input.EntityType, "entity_value": input.EntityValue, "reason": input.Reason, "added_by": input.AddedBy, "created_at": createdAt})
}

func HandleDeleteBlacklist(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.Atoi(r.PathValue("id"))
	if err != nil || id < 1 {
		http.Error(w, "invalid blacklist id", http.StatusBadRequest)
		return
	}
	result, err := database.Pool.Exec(r.Context(), "DELETE FROM blacklist WHERE id=$1", id)
	if err != nil {
		http.Error(w, "could not remove blacklist entry", http.StatusInternalServerError)
		return
	}
	if result.RowsAffected() == 0 {
		http.Error(w, "blacklist entry not found", http.StatusNotFound)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func HandleListAuditLogs(w http.ResponseWriter, r *http.Request) {
	rows, err := database.Pool.Query(r.Context(), `SELECT a.id,
		COALESCE(t.reference,''), COALESCE(t.merchant,''), a.action,
		COALESCE(a.performed_by,''), COALESCE(a.note,''), a.created_at
		FROM audit_log a LEFT JOIN transactions t ON t.id=a.transaction_id
		ORDER BY a.created_at DESC, a.id DESC`)
	if err != nil {
		http.Error(w, "could not load audit logs", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	entries := make([]map[string]any, 0)
	for rows.Next() {
		var id int
		var reference, merchant, action, performedBy, note string
		var createdAt time.Time
		if err := rows.Scan(&id, &reference, &merchant, &action, &performedBy, &note, &createdAt); err != nil {
			http.Error(w, "could not load audit logs", http.StatusInternalServerError)
			return
		}
		entries = append(entries, map[string]any{
			"id": id, "transaction_reference": reference, "merchant": merchant,
			"action": action, "performed_by": performedBy, "note": note, "created_at": createdAt,
		})
	}
	if rows.Err() != nil {
		http.Error(w, "could not load audit logs", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, entries)
}

func HandleListAuditLog(w http.ResponseWriter, r *http.Request) {
	rows, err := database.Pool.Query(r.Context(), `SELECT a.id, a.transaction_id, t.reference,
		a.action, a.performed_by, a.note, a.created_at
		FROM audit_log a LEFT JOIN transactions t ON t.id=a.transaction_id
		ORDER BY a.created_at DESC, a.id DESC LIMIT 1000`)
	if err != nil {
		http.Error(w, "could not load audit log", http.StatusInternalServerError)
		return
	}
	defer rows.Close()
	entries := make([]map[string]any, 0)
	for rows.Next() {
		var id int
		var transactionID *int
		var reference, note *string
		var action, performedBy string
		var createdAt time.Time
		if err := rows.Scan(&id, &transactionID, &reference, &action, &performedBy, &note, &createdAt); err != nil {
			http.Error(w, "could not load audit log", http.StatusInternalServerError)
			return
		}
		entries = append(entries, map[string]any{
			"id": id, "transaction_id": transactionID, "reference": reference, "action": action,
			"performed_by": performedBy, "note": note, "created_at": createdAt,
		})
	}
	if rows.Err() != nil {
		http.Error(w, "could not load audit log", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, entries)
}
