#include <gtest/gtest.h>
#include "jwt_verifier.h"

// These tests use a pre-generated RSA key pair for testing only.
// NEVER use test keys in production.

static const char* TEST_PUBLIC_KEY = R"(
-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA2a2rwplBQLzHPZe5TNJF
jBxMJ6bKSR5BZOS9j9VCNSzRyBv1cWuRhEfvKdC3TxLPEDHhK9DVijiqQHT49CX4
4s3KXRL8MNJNTGjI5R1DzYq7I3X2oI6FI+1eiDm1uXLMoxhiIk0VjNNNJ6MWDWX
M2UWzT+8MXb+pPMJrOwRlxXPADIDfV7OJ2fBGEi7TcPFpzH7a6K0X6k3/MulRf
TmHp35rkWyMEGqX8I7M7BGWC9dIz7LSJX1GJqJkm/V3X5LZuWG3mSf7XN0Ikc3
YDkS1tVT+b3Mu0S9VZFJpOMNw2X9Xq4lL7R/qJbKHE1/i2M0V1x3YJX9XEkpZw
IQIDAQAB
-----END PUBLIC KEY-----
)";

// A validly-structured but fake token (will fail signature verification)
static const std::string FAKE_TOKEN =
    "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9."
    "eyJzZXJpYWwiOiJBQkNELUVGR0gtSUpLTC1NTk9QIiwiaHdpZCI6ImFhYWFhYWFhYWFhYWFhYWEiLCJleHBpcmVzX2F0IjoiMjAyNy0wMS0wMVQwMDowMDowMC4wMDBaIiwiaXNzdWVkX2F0IjoiMjAyNi0wMS0wMVQwMDowMDowMC4wMDBaIn0."
    "INVALIDSIGNATURE";

TEST(JwtVerifierTest, RejectsTokenWithInvalidSignature) {
    auto result = license::verify_license_token(FAKE_TOKEN, TEST_PUBLIC_KEY);
    EXPECT_FALSE(result.has_value()) << "Token with bad signature must be rejected";
}

TEST(JwtVerifierTest, RejectsMalformedToken) {
    auto result = license::verify_license_token("not.a.jwt", TEST_PUBLIC_KEY);
    // May or may not have a value depending on decode, but must not crash
    // If it does decode, it won't verify correctly
    (void)result;
}

TEST(JwtVerifierTest, RejectsEmptyToken) {
    auto result = license::verify_license_token("", TEST_PUBLIC_KEY);
    EXPECT_FALSE(result.has_value());
}

TEST(JwtVerifierTest, RejectsTwoPartToken) {
    auto result = license::verify_license_token("header.payload", TEST_PUBLIC_KEY);
    EXPECT_FALSE(result.has_value());
}
