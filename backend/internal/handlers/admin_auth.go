package handlers

import (
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"net/http"
	"os"
	"strconv"

	"finguard/internal/database"
)

type adminActorContextKey struct{}

func adminActorID(r *http.Request) int {
	userID, _ := r.Context().Value(adminActorContextKey{}).(int)
	return userID
}

func RequireAdminAPIKey(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		expected := os.Getenv("ADMIN_API_KEY")
		if len(expected) < 32 {
			http.Error(w, "admin API is not configured", http.StatusServiceUnavailable)
			return
		}
		providedHash := sha256.Sum256([]byte(r.Header.Get("X-Admin-API-Key")))
		expectedHash := sha256.Sum256([]byte(expected))
		if subtle.ConstantTimeCompare(providedHash[:], expectedHash[:]) != 1 {
			http.Error(w, "administrator access required", http.StatusUnauthorized)
			return
		}
		userID, err := strconv.Atoi(r.Header.Get("X-Admin-User-ID"))
		if err != nil || userID < 1 {
			http.Error(w, "administrator access required", http.StatusUnauthorized)
			return
		}
		if database.Pool == nil {
			http.Error(w, "admin API is unavailable", http.StatusServiceUnavailable)
			return
		}
		var role string
		if err := database.Pool.QueryRow(r.Context(),
			"SELECT role::text FROM users WHERE id = $1", userID,
		).Scan(&role); err != nil {
			http.Error(w, "administrator access required", http.StatusUnauthorized)
			return
		}
		if role != "ADMIN" {
			http.Error(w, "administrator access required", http.StatusForbidden)
			return
		}
		r = r.WithContext(context.WithValue(r.Context(), adminActorContextKey{}, userID))
		next.ServeHTTP(w, r)
	})
}
