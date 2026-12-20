package models

import (
	"encoding/json"
	"strings"
	"testing"
	"time"
)

func TestUserJSONNeverIncludesPasswordHash(t *testing.T) {
	user := User{
		ID:           1,
		Email:        "user@example.com",
		PasswordHash: "sensitive-hash",
		Role:         RoleAnalyst,
		CreatedAt:    time.Unix(0, 0).UTC(),
		UpdatedAt:    time.Unix(0, 0).UTC(),
	}
	encoded, err := json.Marshal(user)
	if err != nil {
		t.Fatalf("marshal user: %v", err)
	}
	if strings.Contains(string(encoded), "password_hash") || strings.Contains(string(encoded), "sensitive-hash") {
		t.Fatalf("user JSON exposed password hash: %s", encoded)
	}
}
