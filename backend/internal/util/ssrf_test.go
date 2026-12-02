package util

import "testing"

func TestValidateEndpointURL(t *testing.T) {
	cases := []struct {
		name       string
		url        string
		allowLocal bool
		wantErr    bool
	}{
		{"empty allowed", "", false, false},
		{"https openai", "https://api.openai.com/v1", false, false},
		{"ftp blocked", "ftp://example.com/v1", false, true},
		{"file blocked", "file:///etc/passwd", false, true},
		{"metadata ip blocked even allowLocal", "http://169.254.169.254/latest/meta-data", true, true},
		{"metadata host blocked", "http://metadata.google.internal/", true, true},
		{"internal postgres blocked", "http://postgres:5432", true, true},
		{"internal seaweedfs blocked", "http://seaweedfs:9000", true, true},
		{"localhost allowed when allowLocal", "http://localhost:11434/v1", true, false},
		{"localhost blocked when !allowLocal", "http://localhost:11434/v1", false, true},
		{"private ip blocked when !allowLocal", "http://192.168.1.50:11434/v1", false, true},
		{"credentials in url blocked", "https://user:pass@api.openai.com/v1", true, true},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			err := ValidateEndpointURL(tc.url, tc.allowLocal)
			if (err != nil) != tc.wantErr {
				t.Errorf("ValidateEndpointURL(%q, %v) err = %v, wantErr = %v", tc.url, tc.allowLocal, err, tc.wantErr)
			}
		})
	}
}

