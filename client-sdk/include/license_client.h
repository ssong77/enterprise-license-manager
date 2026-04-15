#pragma once
#include <string>
#include <optional>
#include "jwt_verifier.h"

namespace license {

enum class LicenseStatus {
    Valid,
    Expired,
    Revoked,
    GracePeriodActive,
    GracePeriodExpired,
    NoLicense,
    ServerError,
};

struct LicenseState {
    std::string token;
    std::string grace_until;   // ISO8601
    std::string expires_at;    // ISO8601
    std::string serial;
    std::string hwid;
};

/**
 * High-level license client.
 *
 * Typical usage:
 *   LicenseClient client("https://license.example.com", PUBLIC_KEY_PEM);
 *   auto status = client.check_or_activate();
 */
class LicenseClient {
public:
    LicenseClient(std::string server_url, std::string public_key_pem,
                  std::string token_path = "");

    /**
     * Main entry point: validate existing token or prompt for activation.
     * Returns current license status.
     */
    LicenseStatus check_or_activate();

    /**
     * Activate a new serial key on this device.
     * Stores resulting token to disk.
     */
    LicenseStatus activate(const std::string& serial);

    /**
     * Send a heartbeat to refresh grace_until.
     */
    LicenseStatus heartbeat();

    /**
     * Deactivate this device (removes license token from disk).
     */
    bool deactivate();

    const LicenseState& state() const { return state_; }

private:
    std::string server_url_;
    std::string public_key_pem_;
    std::string token_path_;
    std::string hwid_;
    LicenseState state_;

    bool load_state_from_disk();
    bool save_state_to_disk();
    bool delete_state_from_disk();

    LicenseStatus validate_local_token();
    bool is_grace_period_valid() const;
};

} // namespace license
