#pragma once
#include <string>
#include <optional>

namespace license {

struct LicensePayload {
    std::string serial;
    std::string hwid;
    std::string expires_at;
    std::string issued_at;
};

/**
 * Verifies a JWT token signed with RS256.
 *
 * @param token     The JWT string (header.payload.signature)
 * @param public_key_pem  RSA public key in PEM format (embedded in binary)
 * @return Parsed payload on success, std::nullopt on verification failure.
 */
std::optional<LicensePayload> verify_license_token(
    const std::string& token,
    const std::string& public_key_pem
);

} // namespace license
