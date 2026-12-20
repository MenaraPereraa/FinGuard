package handlers

import (
	"reflect"
	"testing"
)

func TestParseTransactionStatuses(t *testing.T) {
	tests := []struct {
		name   string
		input  string
		want   []string
		wantOK bool
	}{
		{name: "empty means all", input: "", wantOK: true},
		{name: "all means all", input: "all", wantOK: true},
		{name: "single status", input: "approved", want: []string{"APPROVED"}, wantOK: true},
		{name: "multiple statuses", input: "flagged, BLOCKED", want: []string{"FLAGGED", "BLOCKED"}, wantOK: true},
		{name: "invalid status", input: "PENDING", wantOK: false},
		{name: "empty item", input: "FLAGGED,", wantOK: false},
		{name: "duplicate item", input: "FLAGGED,flagged", wantOK: false},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			got, ok := parseTransactionStatuses(test.input)
			if ok != test.wantOK {
				t.Fatalf("valid = %t, want %t", ok, test.wantOK)
			}
			if !reflect.DeepEqual(got, test.want) {
				t.Fatalf("statuses = %#v, want %#v", got, test.want)
			}
		})
	}
}

func TestTransactionQueryValidation(t *testing.T) {
	if limit, ok := parseTransactionLimit("100"); !ok || limit != 100 {
		t.Fatalf("parseTransactionLimit(100) = %d, %t", limit, ok)
	}
	if _, ok := parseTransactionLimit("101"); ok {
		t.Fatal("limit above maximum should be rejected")
	}
	if offset, ok := parseTransactionOffset("20"); !ok || offset != 20 {
		t.Fatalf("parseTransactionOffset(20) = %d, %t", offset, ok)
	}
	if _, ok := parseTransactionOffset("-1"); ok {
		t.Fatal("negative offset should be rejected")
	}
	if sort, ok := parseTransactionSort("risk_score"); !ok || sort != "risk_score" {
		t.Fatalf("parseTransactionSort(risk_score) = %q, %t", sort, ok)
	}
	if _, ok := parseTransactionSort("created_at; DROP TABLE users"); ok {
		t.Fatal("unrecognized sort key should be rejected")
	}
}
