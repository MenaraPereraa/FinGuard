package handlers

import (
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"finguard/internal/database"

	"github.com/jackc/pgx/v5"
	"golang.org/x/crypto/bcrypt"
)

type editProfileRequest struct {
	Email string `json:"email"`
	Name  string `json:"name"`
}

type profileResponse struct {
	ID        int       `json:"id"`
	FirstName string    `json:"first_name"`
	LastName  string    `json:"last_name"`
	Email     string    `json:"email"`
	Role      string    `json:"role"`
	CreatedAt time.Time `json:"created_at"`
}

func HandleGetProfile(w http.ResponseWriter, r *http.Request) {
	email := strings.TrimSpace(r.URL.Query().Get("email"))
	if email == "" {
		http.Error(w, "Email is required", http.StatusBadRequest)
		return
	}

	profile := profileResponse{Email: email}
	err := database.Pool.QueryRow(r.Context(),
		`SELECT id, COALESCE(first_name, ''), COALESCE(last_name, ''), role::text, created_at
		 FROM users WHERE email = $1`,
		email,
	).Scan(&profile.ID, &profile.FirstName, &profile.LastName, &profile.Role, &profile.CreatedAt)

	if errors.Is(err, pgx.ErrNoRows) {
		http.Error(w, "User not found", http.StatusNotFound)
		return
	}
	if err != nil {
		http.Error(w, "Failed to load profile", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	json.NewEncoder(w).Encode(profile)
}

func HandleChangePassword(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Email       string `json:"email"`
		OldPassword string `json:"old_password"`
		NewPassword string `json:"new_password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}
	if strings.TrimSpace(req.Email) == "" || len(req.OldPassword) == 0 || len(req.NewPassword) < 8 {
		http.Error(w, "A valid email, current password, and password of at least 8 characters are required", http.StatusBadRequest)
		return
	}

	var currentHash string
	err := database.Pool.QueryRow(r.Context(), `SELECT password_hash FROM users WHERE email = $1`, strings.TrimSpace(req.Email)).Scan(&currentHash)
	if errors.Is(err, pgx.ErrNoRows) {
		http.Error(w, "User not found", http.StatusNotFound)
		return
	}
	if err != nil {
		http.Error(w, "Failed to load account", http.StatusInternalServerError)
		return
	}
	if bcrypt.CompareHashAndPassword([]byte(currentHash), []byte(req.OldPassword)) != nil {
		http.Error(w, "Current password is incorrect", http.StatusUnauthorized)
		return
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(req.NewPassword), bcrypt.DefaultCost)
	if err != nil {
		http.Error(w, "Failed to secure password", http.StatusInternalServerError)
		return
	}
	if _, err = database.Pool.Exec(r.Context(), `UPDATE users SET password_hash = $1, updated_at = NOW() WHERE email = $2`, string(hash), strings.TrimSpace(req.Email)); err != nil {
		http.Error(w, "Failed to update password", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"message": "Password updated successfully"})
}

func HandleEditProfile(w http.ResponseWriter, r *http.Request) {
	var req editProfileRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Email == "" || strings.TrimSpace(req.Name) == "" {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	parts := strings.SplitN(strings.Join(strings.Fields(req.Name), " "), " ", 2)
	firstName := parts[0]
	lastName := ""
	if len(parts) > 1 {
		lastName = parts[1]
	}

	if utf8.RuneCountInString(firstName) > 100 || utf8.RuneCountInString(lastName) > 100 {
		http.Error(w, "Name is too long", http.StatusBadRequest)
		return
	}

	cmd, err := database.Pool.Exec(r.Context(),
		`UPDATE users SET first_name = $1, last_name = $2, updated_at = NOW() WHERE email = $3`,
		firstName, lastName, req.Email,
	)
	if err != nil {
		http.Error(w, "Failed to update profile in DB", http.StatusInternalServerError)
		return
	}

	if cmd.RowsAffected() == 0 {
		http.Error(w, "User not found", http.StatusNotFound)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{
		"message": "Profile updated successfully",
	})
}