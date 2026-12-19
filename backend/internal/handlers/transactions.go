package handlers

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"finguard/internal/database"

	"github.com/jackc/pgx/v5"
)

type transaction struct {
	ID          int        `json:"id"`
	Reference   string     `json:"reference"`
	Merchant    string     `json:"merchant"`
	Category    string     `json:"category"`
	Amount      float64    `json:"amount"`
	Currency    string     `json:"currency"`
	RiskScore   int        `json:"risk_score"`
	Status      string     `json:"status"`
	Location    string     `json:"location"`
	CardLast4   string     `json:"card_last4"`
	IPAddress   string     `json:"ip_address"`
	RiskFactors []string   `json:"risk_factors"`
	CreatedAt   time.Time  `json:"created_at"`
	ReviewedBy  *string    `json:"reviewed_by"`
	ReviewNote  *string    `json:"review_note"`
	ReviewedAt  *time.Time `json:"reviewed_at"`
}

type auditEntry struct {
	Action      string    `json:"action"`
	PerformedBy string    `json:"performed_by"`
	Note        *string   `json:"note"`
	CreatedAt   time.Time `json:"created_at"`
}

const transactionColumns = `id, reference, merchant, category, amount, currency, risk_score, status,
	location, card_last4, ip_address, risk_factors, created_at, reviewed_by, review_note, reviewed_at`

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}

func scanTransaction(row pgx.Row) (transaction, error) {
	var tx transaction
	err := row.Scan(
		&tx.ID, &tx.Reference, &tx.Merchant, &tx.Category, &tx.Amount, &tx.Currency,
		&tx.RiskScore, &tx.Status, &tx.Location, &tx.CardLast4, &tx.IPAddress,
		&tx.RiskFactors, &tx.CreatedAt, &tx.ReviewedBy, &tx.ReviewNote, &tx.ReviewedAt,
	)
	if tx.RiskFactors == nil {
		tx.RiskFactors = []string{}
	}
	return tx, err
}

func HandleListTransactions(w http.ResponseWriter, r *http.Request) {
	args := make([]any, 0, 3)
	conditions := make([]string, 0, 3)
	status := strings.ToUpper(strings.TrimSpace(r.URL.Query().Get("status")))
	if status != "" && status != "ALL" {
		if status != "APPROVED" && status != "FLAGGED" && status != "BLOCKED" {
			http.Error(w, "invalid status", http.StatusBadRequest)
			return
		}
		args = append(args, status)
		conditions = append(conditions, fmt.Sprintf("status = $%d", len(args)))
	}

	if days := rangeDays(r.URL.Query().Get("range"), 90); days > 0 {
		args = append(args, days)
		conditions = append(conditions, fmt.Sprintf("created_at >= NOW() - ($%d * INTERVAL '1 day')", len(args)))
	}

	if search := strings.TrimSpace(r.URL.Query().Get("search")); search != "" {
		args = append(args, "%"+search+"%")
		p := fmt.Sprintf("$%d", len(args))
		conditions = append(conditions, "(reference ILIKE "+p+" OR merchant ILIKE "+p+" OR category ILIKE "+p+")")
	}

	query := "SELECT " + transactionColumns + " FROM transactions"
	if len(conditions) > 0 {
		query += " WHERE " + strings.Join(conditions, " AND ")
	}
	query += " ORDER BY created_at DESC, id DESC LIMIT 1000"

	rows, err := database.Pool.Query(r.Context(), query, args...)
	if err != nil {
		http.Error(w, "could not load transactions", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	items := make([]transaction, 0)
	for rows.Next() {
		tx, err := scanTransaction(rows)
		if err != nil {
			http.Error(w, "could not load transactions", http.StatusInternalServerError)
			return
		}
		items = append(items, tx)
	}
	if rows.Err() != nil {
		http.Error(w, "could not load transactions", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, items)
}

func HandleGetTransaction(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.Atoi(r.PathValue("id"))
	if err != nil || id < 1 {
		http.Error(w, "invalid transaction id", http.StatusBadRequest)
		return
	}
	tx, err := scanTransaction(database.Pool.QueryRow(r.Context(),
		"SELECT "+transactionColumns+" FROM transactions WHERE id = $1", id))
	if errors.Is(err, pgx.ErrNoRows) {
		http.Error(w, "transaction not found", http.StatusNotFound)
		return
	}
	if err != nil {
		http.Error(w, "could not load transaction", http.StatusInternalServerError)
		return
	}

	rows, err := database.Pool.Query(r.Context(),
		`SELECT action, performed_by, note, created_at FROM audit_log
		 WHERE transaction_id = $1 ORDER BY created_at DESC, id DESC`, id)
	if err != nil {
		http.Error(w, "could not load transaction audit", http.StatusInternalServerError)
		return
	}
	defer rows.Close()
	audit := make([]auditEntry, 0)
	for rows.Next() {
		var entry auditEntry
		if err := rows.Scan(&entry.Action, &entry.PerformedBy, &entry.Note, &entry.CreatedAt); err != nil {
			http.Error(w, "could not load transaction audit", http.StatusInternalServerError)
			return
		}
		audit = append(audit, entry)
	}
	if rows.Err() != nil {
		http.Error(w, "could not load transaction audit", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"transaction": tx, "audit": audit})
}

type createTransactionRequest struct {
	Merchant  string  `json:"merchant"`
	Category  string  `json:"category"`
	Amount    float64 `json:"amount"`
	Currency  string  `json:"currency"`
	Location  string  `json:"location"`
	CardLast4 string  `json:"card_last4"`
	IPAddress string  `json:"ip_address"`
}

type riskRule struct {
	ID            int     `json:"id"`
	Name          string  `json:"name"`
	Description   string  `json:"description"`
	ConditionType string  `json:"condition_type"`
	Threshold     float64 `json:"threshold"`
	MatchValue    string  `json:"match_value"`
	Score         int     `json:"score"`
	Enabled       bool    `json:"enabled"`
}

func assessTransaction(r *http.Request, input createTransactionRequest) (int, string, []string, error) {
	rows, err := database.Pool.Query(r.Context(),
		`SELECT id, name, description, condition_type, threshold, match_value, score, enabled
		 FROM risk_rules WHERE enabled = TRUE ORDER BY id`)
	if err != nil {
		return 0, "", nil, err
	}
	defer rows.Close()

	score := 0
	factors := make([]string, 0)
	for rows.Next() {
		var rule riskRule
		if err := rows.Scan(&rule.ID, &rule.Name, &rule.Description, &rule.ConditionType,
			&rule.Threshold, &rule.MatchValue, &rule.Score, &rule.Enabled); err != nil {
			return 0, "", nil, err
		}
		matched := false
		switch strings.ToUpper(rule.ConditionType) {
		case "AMOUNT_GT":
			matched = input.Amount > rule.Threshold
		case "AMOUNT_GTE":
			matched = input.Amount >= rule.Threshold
		case "CATEGORY":
			matched = strings.EqualFold(input.Category, rule.MatchValue)
		case "LOCATION":
			matched = strings.EqualFold(input.Location, rule.MatchValue)
		case "IP_ADDRESS":
			matched = input.IPAddress == rule.MatchValue
		}
		if matched {
			score += rule.Score
			factor := rule.Description
			if factor == "" {
				factor = rule.Name
			}
			factors = append(factors, factor)
		}
	}
	if err := rows.Err(); err != nil {
		return 0, "", nil, err
	}

	if len(factors) == 0 && score == 0 {
		factors = []string{}
	}
	if score > 100 {
		score = 100
	}
	status := "APPROVED"
	if score >= 80 {
		status = "BLOCKED"
	} else if score >= 50 {
		status = "FLAGGED"
	}
	return score, status, factors, nil
}

func HandleCreateTransaction(w http.ResponseWriter, r *http.Request) {
	var input createTransactionRequest
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}
	input.Merchant = strings.TrimSpace(input.Merchant)
	input.Category = strings.TrimSpace(input.Category)
	input.Currency = strings.ToUpper(strings.TrimSpace(input.Currency))
	if input.Merchant == "" || input.Amount < 0.01 || input.Amount > 999999999999.99 {
		http.Error(w, "merchant and a positive amount are required", http.StatusBadRequest)
		return
	}
	if input.Category == "" {
		input.Category = "Other"
	}
	if input.Currency == "" {
		input.Currency = "LKR"
	}
	if input.CardLast4 == "" {
		input.CardLast4 = "4242"
	}
	if len(input.CardLast4) != 4 {
		http.Error(w, "card_last4 must contain exactly four digits", http.StatusBadRequest)
		return
	}
	for _, digit := range input.CardLast4 {
		if digit < '0' || digit > '9' {
			http.Error(w, "card_last4 must contain exactly four digits", http.StatusBadRequest)
			return
		}
	}

	score, status, factors, err := assessTransaction(r, input)
	if err != nil {
		http.Error(w, "could not evaluate risk rules", http.StatusInternalServerError)
		return
	}
	random := make([]byte, 5)
	if _, err := rand.Read(random); err != nil {
		http.Error(w, "could not generate transaction reference", http.StatusInternalServerError)
		return
	}
	reference := "FG-" + time.Now().UTC().Format("20060102") + "-" + strings.ToUpper(hex.EncodeToString(random))
	tx, err := scanTransaction(database.Pool.QueryRow(r.Context(),
		`INSERT INTO transactions (reference, merchant, category, amount, currency, risk_score, status,
		 location, card_last4, ip_address, risk_factors)
		 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
		 RETURNING `+transactionColumns,
		reference, input.Merchant, input.Category, input.Amount, input.Currency, score, status,
		input.Location, input.CardLast4, input.IPAddress, factors))
	if err != nil {
		http.Error(w, "could not save transaction", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusCreated, tx)
}

type reviewTransactionRequest struct {
	Action     string `json:"action"`
	Note       string `json:"note"`
	ReviewedBy string `json:"reviewed_by"`
}

func HandleReviewTransaction(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.Atoi(r.PathValue("id"))
	if err != nil || id < 1 {
		http.Error(w, "invalid transaction id", http.StatusBadRequest)
		return
	}
	var input reviewTransactionRequest
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}
	input.Action = strings.ToUpper(strings.TrimSpace(input.Action))
	input.Note = strings.TrimSpace(input.Note)
	input.ReviewedBy = strings.TrimSpace(input.ReviewedBy)
	if input.Action != "APPROVED" && input.Action != "BLOCKED" {
		http.Error(w, "action must be APPROVED or BLOCKED", http.StatusBadRequest)
		return
	}
	if input.Note == "" {
		http.Error(w, "review note is required", http.StatusBadRequest)
		return
	}
	if input.ReviewedBy == "" {
		input.ReviewedBy = "analyst"
	}

	tx, err := database.Pool.Begin(r.Context())
	if err != nil {
		http.Error(w, "could not begin review", http.StatusInternalServerError)
		return
	}
	defer tx.Rollback(r.Context())
	updated, err := scanTransaction(tx.QueryRow(r.Context(),
		`UPDATE transactions SET status = $1, reviewed_by = $2, review_note = $3, reviewed_at = NOW()
		 WHERE id = $4 RETURNING `+transactionColumns,
		input.Action, input.ReviewedBy, input.Note, id))
	if errors.Is(err, pgx.ErrNoRows) {
		http.Error(w, "transaction not found", http.StatusNotFound)
		return
	}
	if err != nil {
		http.Error(w, "could not review transaction", http.StatusInternalServerError)
		return
	}
	if _, err := tx.Exec(r.Context(),
		`INSERT INTO audit_log (transaction_id, action, performed_by, note) VALUES ($1,$2,$3,$4)`,
		id, input.Action, input.ReviewedBy, input.Note); err != nil {
		http.Error(w, "could not record transaction review", http.StatusInternalServerError)
		return
	}
	if err := tx.Commit(r.Context()); err != nil {
		http.Error(w, "could not save transaction review", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, updated)
}

func HandleListAlerts(w http.ResponseWriter, r *http.Request) {
	rows, err := database.Pool.Query(r.Context(),
		"SELECT "+transactionColumns+` FROM transactions WHERE status = 'FLAGGED'
		 ORDER BY risk_score DESC, created_at DESC, id DESC`)
	if err != nil {
		http.Error(w, "could not load alerts", http.StatusInternalServerError)
		return
	}
	defer rows.Close()
	items := make([]transaction, 0)
	for rows.Next() {
		tx, err := scanTransaction(rows)
		if err != nil {
			http.Error(w, "could not load alerts", http.StatusInternalServerError)
			return
		}
		items = append(items, tx)
	}
	if rows.Err() != nil {
		http.Error(w, "could not load alerts", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, items)
}

func rangeDays(value string, fallback int) int {
	switch strings.ToLower(strings.TrimSpace(value)) {
	case "7d":
		return 7
	case "30d":
		return 30
	case "90d":
		return 90
	case "all":
		return 0
	case "":
		return fallback
	default:
		return fallback
	}
}

func HandleAnalytics(w http.ResponseWriter, r *http.Request) {
	days := rangeDays(r.URL.Query().Get("range"), 7)
	where := ""
	args := []any{}
	if days > 0 {
		args = append(args, days)
		where = " WHERE created_at >= NOW() - ($1 * INTERVAL '1 day')"
	}

	var kpi struct {
		TotalTransactions int     `json:"total_transactions"`
		FlaggedCount      int     `json:"flagged_count"`
		BlockedCount      int     `json:"blocked_count"`
		ApprovedCount     int     `json:"approved_count"`
		FraudRate         float64 `json:"fraud_rate"`
		AvgRiskScore      float64 `json:"avg_risk_score"`
	}
	err := database.Pool.QueryRow(r.Context(), `SELECT COUNT(*),
		COUNT(*) FILTER (WHERE status = 'FLAGGED'),
		COUNT(*) FILTER (WHERE status = 'BLOCKED'),
		COUNT(*) FILTER (WHERE status = 'APPROVED'),
		COALESCE(100.0 * COUNT(*) FILTER (WHERE status IN ('FLAGGED','BLOCKED')) / NULLIF(COUNT(*),0), 0),
		COALESCE(AVG(risk_score), 0)
		FROM transactions`+where, args...).Scan(
		&kpi.TotalTransactions, &kpi.FlaggedCount, &kpi.BlockedCount, &kpi.ApprovedCount,
		&kpi.FraudRate, &kpi.AvgRiskScore)
	if err != nil {
		http.Error(w, "could not load analytics", http.StatusInternalServerError)
		return
	}

	type trendItem struct {
		Date    string `json:"date"`
		Total   int    `json:"total"`
		Flagged int    `json:"flagged"`
		Blocked int    `json:"blocked"`
	}
	trend := make([]trendItem, 0)
	trendDays := days
	if trendDays <= 0 {
		trendDays = 30
	}
	if trendDays > 90 {
		trendDays = 90
	}
	trendMap := make(map[string]trendItem)
	rows, err := database.Pool.Query(r.Context(), `SELECT TO_CHAR(created_at::date, 'YYYY-MM-DD'),
		COUNT(*), COUNT(*) FILTER (WHERE status = 'FLAGGED'), COUNT(*) FILTER (WHERE status = 'BLOCKED')
		FROM transactions WHERE created_at >= CURRENT_DATE - ($1 * INTERVAL '1 day')
		GROUP BY created_at::date`, trendDays-1)
	if err != nil {
		http.Error(w, "could not load analytics trend", http.StatusInternalServerError)
		return
	}
	for rows.Next() {
		var item trendItem
		if err := rows.Scan(&item.Date, &item.Total, &item.Flagged, &item.Blocked); err != nil {
			rows.Close()
			http.Error(w, "could not load analytics trend", http.StatusInternalServerError)
			return
		}
		trendMap[item.Date] = item
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		http.Error(w, "could not load analytics trend", http.StatusInternalServerError)
		return
	}
	today := time.Now().UTC().Truncate(24 * time.Hour)
	for offset := trendDays - 1; offset >= 0; offset-- {
		date := today.AddDate(0, 0, -offset).Format("2006-01-02")
		item, ok := trendMap[date]
		if !ok {
			item = trendItem{Date: date}
		}
		trend = append(trend, item)
	}

	type distributionItem struct {
		Name  string  `json:"name"`
		Value float64 `json:"value"`
		Color string  `json:"color"`
	}
	distribution := []distributionItem{
		{Name: "Low Risk", Color: "#10b981"},
		{Name: "Medium Risk", Color: "#f59e0b"},
		{Name: "High Risk", Color: "#ef4444"},
	}
	var low, medium, high int
	err = database.Pool.QueryRow(r.Context(), `SELECT
		COUNT(*) FILTER (WHERE risk_score < 35),
		COUNT(*) FILTER (WHERE risk_score >= 35 AND risk_score < 70),
		COUNT(*) FILTER (WHERE risk_score >= 70) FROM transactions`+where, args...).Scan(&low, &medium, &high)
	if err != nil {
		http.Error(w, "could not load analytics distribution", http.StatusInternalServerError)
		return
	}
	for i, count := range []int{low, medium, high} {
		if kpi.TotalTransactions > 0 {
			distribution[i].Value = float64(count) * 100 / float64(kpi.TotalTransactions)
		}
	}

	type merchantItem struct {
		Merchant string `json:"merchant"`
		Flagged  int    `json:"flagged"`
		Blocked  int    `json:"blocked"`
		PeakRisk int    `json:"peak_risk"`
	}
	topMerchants := make([]merchantItem, 0)
	rows, err = database.Pool.Query(r.Context(), `SELECT merchant,
		COUNT(*) FILTER (WHERE status = 'FLAGGED'), COUNT(*) FILTER (WHERE status = 'BLOCKED'),
		COALESCE(MAX(risk_score),0) FROM transactions`+where+`
		GROUP BY merchant HAVING COUNT(*) FILTER (WHERE status IN ('FLAGGED','BLOCKED')) > 0
		ORDER BY (COUNT(*) FILTER (WHERE status IN ('FLAGGED','BLOCKED'))) DESC,
		MAX(risk_score) DESC, merchant LIMIT 10`, args...)
	if err != nil {
		http.Error(w, "could not load analytics merchants", http.StatusInternalServerError)
		return
	}
	for rows.Next() {
		var item merchantItem
		if err := rows.Scan(&item.Merchant, &item.Flagged, &item.Blocked, &item.PeakRisk); err != nil {
			rows.Close()
			http.Error(w, "could not load analytics merchants", http.StatusInternalServerError)
			return
		}
		topMerchants = append(topMerchants, item)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		http.Error(w, "could not load analytics merchants", http.StatusInternalServerError)
		return
	}

	type categoryItem struct {
		Category string  `json:"category"`
		AvgRisk  float64 `json:"avg_risk"`
		TxCount  int     `json:"tx_count"`
	}
	categoryRisk := make([]categoryItem, 0)
	rows, err = database.Pool.Query(r.Context(), `SELECT category, AVG(risk_score), COUNT(*)
		FROM transactions`+where+` GROUP BY category ORDER BY AVG(risk_score) DESC, category LIMIT 10`, args...)
	if err != nil {
		http.Error(w, "could not load analytics categories", http.StatusInternalServerError)
		return
	}
	for rows.Next() {
		var item categoryItem
		if err := rows.Scan(&item.Category, &item.AvgRisk, &item.TxCount); err != nil {
			rows.Close()
			http.Error(w, "could not load analytics categories", http.StatusInternalServerError)
			return
		}
		categoryRisk = append(categoryRisk, item)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		http.Error(w, "could not load analytics categories", http.StatusInternalServerError)
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"kpi": kpi, "trend": trend, "risk_distribution": distribution,
		"top_merchants": topMerchants, "category_risk": categoryRisk,
	})
}
