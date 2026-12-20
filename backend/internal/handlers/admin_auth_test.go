package handlers

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestRequireAdminAPIKey(t *testing.T) {
	t.Setenv("ADMIN_API_KEY", "0123456789abcdef0123456789abcdef")
	called := false
	handler := RequireAdminAPIKey(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		called = true
		w.WriteHeader(http.StatusNoContent)
	}))

	for _, test := range []struct {
		name       string
		apiKey     string
		userID     string
		wantStatus int
		wantCalled bool
	}{
		{name: "missing key", wantStatus: http.StatusUnauthorized},
		{name: "wrong key", apiKey: "wrong", userID: "1", wantStatus: http.StatusUnauthorized},
		{name: "missing user identity", apiKey: "0123456789abcdef0123456789abcdef", wantStatus: http.StatusUnauthorized},
	} {
		t.Run(test.name, func(t *testing.T) {
			called = false
			request := httptest.NewRequest(http.MethodGet, "/api/admin/users", nil)
			if test.apiKey != "" {
				request.Header.Set("X-Admin-API-Key", test.apiKey)
			}
			if test.userID != "" {
				request.Header.Set("X-Admin-User-ID", test.userID)
			}
			response := httptest.NewRecorder()
			handler.ServeHTTP(response, request)
			if response.Code != test.wantStatus {
				t.Fatalf("status = %d, want %d", response.Code, test.wantStatus)
			}
			if called != test.wantCalled {
				t.Fatalf("handler called = %t, want %t", called, test.wantCalled)
			}
		})
	}
}

func TestRequireAdminAPIKeyFailsClosedWithoutStrongConfiguration(t *testing.T) {
	t.Setenv("ADMIN_API_KEY", "short")
	handler := RequireAdminAPIKey(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		t.Fatal("handler must not be called without configured key")
	}))
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, httptest.NewRequest(http.MethodGet, "/api/admin/users", nil))
	if response.Code != http.StatusServiceUnavailable {
		t.Fatalf("status = %d, want %d", response.Code, http.StatusServiceUnavailable)
	}
}
