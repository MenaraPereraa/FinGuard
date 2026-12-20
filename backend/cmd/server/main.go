package main

import (
	"context"
	"log"
	"net/http"
	"os"

	"finguard/internal/database"
	"finguard/internal/handlers"

	"github.com/joho/godotenv"
)

func enableCORS(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "http://localhost:3000")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")

		if r.Method == "OPTIONS" {
			w.WriteHeader(http.StatusOK)
			return
		}

		next.ServeHTTP(w, r)
	})
}

func main() {
	// Load environment
	if err := godotenv.Load(); err != nil {
		log.Println("No .env file found, using system env variables")
	}

	ctx := context.Background()

	// Connect to PostgreSQL database
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		dbURL = os.Getenv("DB_URL")
	}

	if err := database.Connect(ctx, dbURL); err != nil {
		log.Fatalf("Database connection failed: %v", err)
	}

	// Run DB migrations and seed data
	if err := database.RunMigrations(ctx); err != nil {
		log.Fatalf("Database migration failed: %v", err)
	}

	// Setup API routes
	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/signup", handlers.HandleSignup)
	mux.HandleFunc("POST /api/login", handlers.HandleLogin)
	mux.HandleFunc("POST /api/forgot-password", handlers.HandleForgotPassword)
	mux.HandleFunc("POST /api/reset-password", handlers.HandleResetPassword)
	mux.HandleFunc("GET /api/profile", handlers.HandleGetProfile)
	mux.HandleFunc("PUT /api/profile/edit", handlers.HandleEditProfile)
	mux.HandleFunc("PUT /api/profile/password", handlers.HandleChangePassword)

	// Transaction, alert, and analytics routes
	mux.HandleFunc("GET /api/transactions", handlers.HandleListTransactions)
	mux.HandleFunc("POST /api/transactions", handlers.HandleCreateTransaction)
	mux.HandleFunc("GET /api/transactions/{id}", handlers.HandleGetTransaction)
	mux.HandleFunc("PUT /api/transactions/{id}/review", handlers.HandleReviewTransaction)
	mux.HandleFunc("GET /api/alerts", handlers.HandleListAlerts)
	mux.HandleFunc("GET /api/analytics", handlers.HandleAnalytics)

	// Administrator APIs
	adminHandler := func(handler http.HandlerFunc) http.Handler {
		return handlers.RequireAdminAPIKey(handler)
	}
	mux.Handle("GET /api/admin/users", adminHandler(handlers.HandleListAdminUsers))
	mux.Handle("POST /api/admin/users", adminHandler(handlers.HandleCreateAdminUser))
	mux.Handle("PUT /api/admin/users/{id}", adminHandler(handlers.HandleUpdateAdminUser))
	mux.Handle("PUT /api/admin/users/{id}/role", adminHandler(handlers.HandleUpdateAdminUserRole))
	mux.Handle("DELETE /api/admin/users/{id}", adminHandler(handlers.HandleDeleteAdminUser))
	mux.Handle("GET /api/admin/rules", adminHandler(handlers.HandleListRiskRules))
	mux.Handle("POST /api/admin/rules", adminHandler(handlers.HandleCreateRiskRule))
	mux.Handle("PUT /api/admin/rules/{id}", adminHandler(handlers.HandleUpdateRiskRule))
	mux.Handle("DELETE /api/admin/rules/{id}", adminHandler(handlers.HandleDeleteRiskRule))
	mux.Handle("GET /api/admin/risk-rules", adminHandler(handlers.HandleListRiskRules))
	mux.Handle("POST /api/admin/risk-rules", adminHandler(handlers.HandleCreateRiskRule))
	mux.Handle("PUT /api/admin/risk-rules/{id}", adminHandler(handlers.HandleUpdateRiskRule))
	mux.Handle("DELETE /api/admin/risk-rules/{id}", adminHandler(handlers.HandleDeleteRiskRule))
	mux.Handle("GET /api/admin/audit-log", adminHandler(handlers.HandleListAuditLog))
	mux.Handle("GET /api/admin/audit-logs", adminHandler(handlers.HandleListAuditLogs))
	mux.Handle("GET /api/admin/blacklist", adminHandler(handlers.HandleListBlacklist))
	mux.Handle("POST /api/admin/blacklist", adminHandler(handlers.HandleCreateBlacklist))
	mux.Handle("DELETE /api/admin/blacklist/{id}", adminHandler(handlers.HandleDeleteBlacklist))

	// Wrap router with CORS middleware
	handlerWithCORS := enableCORS(mux)

	// Start HTTP server
	log.Println("FinGuard backend server listening on :8080...")
	if err := http.ListenAndServe(":8080", handlerWithCORS); err != nil {
		log.Fatalf("Server failed: %v", err)
	}
}
