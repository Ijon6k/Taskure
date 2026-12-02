package handler

import "testing"

func TestFormatDisplayVersion(t *testing.T) {
	cases := []struct {
		appVersion, imageTag, sha, latest, want string
	}{
		{"v0.1.0", "latest", "abc1234", "v0.1.0", "latest (v0.1.0)"},
		{"latest", "latest", "abc1234", "v0.2.0", "latest (v0.2.0)"},
		{"latest", "latest", "local", "", "latest"},
		{"v0.1.0", "v0.1.0", "abc1234", "", "v0.1.0"},
		{"dev", "dev", "abc1234", "", "dev (abc1234)"},
		{"dev", "dev", "local", "", "dev"},
	}
	for _, tc := range cases {
		if got := formatDisplayVersion(tc.appVersion, tc.imageTag, tc.sha, tc.latest); got != tc.want {
			t.Errorf("formatDisplayVersion(%q, %q, %q, %q) = %q, want %q",
				tc.appVersion, tc.imageTag, tc.sha, tc.latest, got, tc.want)
		}
	}
}

func TestCompareSemver(t *testing.T) {
	if compareSemver("v0.2.0", "v0.1.0") <= 0 {
		t.Fatal("expected v0.2.0 > v0.1.0")
	}
	if compareSemver("v0.1.0", "0.1.0") != 0 {
		t.Fatal("expected v0.1.0 == 0.1.0")
	}
	if compareSemver("v0.1.0", "v0.1.1") >= 0 {
		t.Fatal("expected v0.1.0 < v0.1.1")
	}
}

