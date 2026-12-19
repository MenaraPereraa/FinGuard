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
	UpdatedAt time.Time `json:"updated_at"`
}

func HandleListAdminUsers(w http.ResponseWriter, r *http.Request) {
	rows, err := database.Pool.Query(r.Context(),
		`SELECT id, COALESCE(first_name,''), COALESCE(last_name,''), email, role::text, created_at, updated_at
		 FROM users ORDER BY created_at DESC, id DESC`)
	if err != nil {
		http.Error(w, "could not load users", http.StatusInternalServerError)
		return
	}
	defer rows.Close()
	users := make([]adminUser, 0)
	for rows.Next() {
		var user adminUser
		if err := rows.Scan(&user.ID, &user.FirstName, &user.LastName, &user.Email, &user.Role, &user.CreatedAt, &user.UpdatedAt); err != nil {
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
		 RETURNING id, COALESCE(first_name,''), COALESCE(last_name,''), email, role::text, created_at, updated_at`,
		strings.TrimSpace(input.FirstName), strings.TrimSpace(input.LastName), input.Email, string(hash), input.Role,
	).Scan(&user.ID, &user.FirstName, &user.LastName, &user.Email, &user.Role, &user.CreatedAt, &user.UpdatedAt)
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
		 RETURNING id, COALESCE(first_name,''), COALESCE(last_name,''), email, role::text, created_at, updated_at`,
		strings.TrimSpace(input.FirstName), strings.TrimSpace(input.LastName), input.Email, input.Role, passwordHash, id,
	).Scan(&user.ID, &user.FirstName, &user.LastName, &user.Email, &user.Role, &user.CreatedAt, &user.UpdatedAt)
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
	var input riskRuleRequest
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}
	if err := normalizeRiskRule(&input); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	var result map[string]any
	var name, description, conditionType, matchValue string
	var threshold float64
	var score int
	var enabled bool
	var createdAt, updatedAt time.Time
	err = database.Pool.QueryRow(r.Context(),
		`UPDATE risk_rules SET name=$1, description=$2, condition_type=$3, threshold=$4, match_value=$5,
		 score=$6, enabled=$7, updated_at=NOW() WHERE id=$8
		 RETURNING id, name, description, condition_type, threshold, match_value, score, enabled, created_at, updated_at`,
		input.Name, input.Description, input.ConditionType, input.Threshold, input.MatchValue, input.Score, *input.Enabled, id,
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
