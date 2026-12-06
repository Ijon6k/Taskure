package middleware

import (
	"crypto/subtle"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
)

const (
	AuthCookieName = "taskure_token"
	CtxUserID      = "user_id"
	CtxUserRole    = "user_role"
	CtxIsInternal  = "is_internal"
)

// UserValidator verifies a token's subject against current DB state so
// deactivated users or revoked sessions are rejected immediately.
type UserValidator func(userID string) (role string, isActive bool, tokenVersion int, err error)

func extractToken(c *gin.Context) string {
	if cookie, err := c.Cookie(AuthCookieName); err == nil && strings.TrimSpace(cookie) != "" {
		return strings.TrimSpace(cookie)
	}
	header := c.GetHeader("Authorization")
	if header == "" {
		return ""
	}
	parts := strings.SplitN(header, " ", 2)
	if len(parts) != 2 || strings.ToLower(parts[0]) != "bearer" {
		return ""
	}
	return strings.TrimSpace(parts[1])
}

func validateJWT(tokenStr, jwtSecret string, validator UserValidator) (string, string, int, string) {
	if tokenStr == "" {
		return "", "", http.StatusUnauthorized, "authentication required"
	}

	token, err := jwt.Parse(tokenStr, func(token *jwt.Token) (any, error) {
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, jwt.ErrSignatureInvalid
		}
		return []byte(jwtSecret), nil
	})
	if err != nil || !token.Valid {
		return "", "", http.StatusUnauthorized, "invalid or expired token"
	}

	claims, ok := token.Claims.(jwt.MapClaims)
	if !ok {
		return "", "", http.StatusUnauthorized, "invalid token claims"
	}

	sub, _ := claims["sub"].(string)
	if sub == "" {
		return "", "", http.StatusUnauthorized, "invalid token subject"
	}

	role, _ := claims["role"].(string)
	if role == "" {
		role = "member"
	}

	if validator != nil {
		dbRole, active, dbTV, err := validator(sub)
		if err != nil || !active {
			return "", "", http.StatusUnauthorized, "account is inactive or not found"
		}
		if tvFloat, ok := claims["tv"].(float64); ok && int(tvFloat) != dbTV {
			return "", "", http.StatusUnauthorized, "session has been revoked"
		}
		if dbRole != "" {
			role = dbRole
		}
	}

	return sub, role, 0, ""
}

// Auth validates a session cookie or Bearer JWT and stores user_id and user_role in context.
func Auth(jwtSecret string, validator UserValidator) gin.HandlerFunc {
	return func(c *gin.Context) {
		tokenStr := extractToken(c)
		uid, role, status, msg := validateJWT(tokenStr, jwtSecret, validator)
		if status != 0 {
			c.AbortWithStatusJSON(status, gin.H{"error": msg})
			return
		}
		c.Set(CtxUserID, uid)
		c.Set(CtxUserRole, role)
		c.Next()
	}
}

// RequireAdmin ensures the authenticated user has the admin role.
func RequireAdmin() gin.HandlerFunc {
	return func(c *gin.Context) {
		if GetUserRole(c) != "admin" {
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{"error": "admin privileges required"})
			return
		}
		c.Next()
	}
}

// InternalAuth validates X-Internal-Token for service-to-service endpoints (Go <-> Python AI).
func InternalAuth(internalToken string) gin.HandlerFunc {
	return func(c *gin.Context) {
		if !hasValidInternalToken(c, internalToken) {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "unauthorized internal request"})
			return
		}
		c.Set(CtxIsInternal, true)
		c.Next()
	}
}

// AuthOrInternal allows either a valid internal service token or an authenticated user JWT.
func AuthOrInternal(jwtSecret, internalToken string, validator UserValidator) gin.HandlerFunc {
	return func(c *gin.Context) {
		if hasValidInternalToken(c, internalToken) {
			c.Set(CtxIsInternal, true)
			c.Next()
			return
		}
		tokenStr := extractToken(c)
		uid, role, status, msg := validateJWT(tokenStr, jwtSecret, validator)
		if status != 0 {
			c.AbortWithStatusJSON(status, gin.H{"error": msg})
			return
		}
		c.Set(CtxUserID, uid)
		c.Set(CtxUserRole, role)
		c.Next()
	}
}

func hasValidInternalToken(c *gin.Context, internalToken string) bool {
	if internalToken == "" {
		return false
	}
	provided := c.GetHeader("X-Internal-Token")
	if len(provided) != len(internalToken) {
		return false
	}
	return subtle.ConstantTimeCompare([]byte(provided), []byte(internalToken)) == 1
}

// GetUserID returns the authenticated user's UUID from Gin context.
func GetUserID(c *gin.Context) string {
	v, _ := c.Get(CtxUserID)
	s, _ := v.(string)
	return s
}

// GetUserRole returns the authenticated user's role from Gin context.
func GetUserRole(c *gin.Context) string {
	v, _ := c.Get(CtxUserRole)
	s, _ := v.(string)
	return s
}

// IsInternal reports whether the request was authenticated via X-Internal-Token.
func IsInternal(c *gin.Context) bool {
	v, _ := c.Get(CtxIsInternal)
	b, _ := v.(bool)
	return b
}
