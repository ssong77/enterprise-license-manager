#include "license_client.h"
#include "hwid.h"
#include "http_client.h"
#include <nlohmann/json.hpp>
#include <fstream>
#include <sstream>
#include <iostream>
#include <ctime>

namespace license {

namespace {
// Bundled RSA public key (replace with your actual generated key)
// This is embedded at compile time — private key never leaves the server.
const char* EMBEDDED_PUBLIC_KEY = R"(
-----BEGIN PUBLIC KEY-----
# REPLACE THIS WITH YOUR ACTUAL RSA PUBLIC KEY (2048-bit minimum)
# Generate with: openssl genrsa -out private_key.pem 2048
#                openssl rsa -in private_key.pem -pubout -out public_key.pem
-----END PUBLIC KEY-----
)";

std::string get_default_token_path() {
#ifdef _WIN32
    const char* appdata = getenv("APPDATA");
    return appdata ? std::string(appdata) + "\\gcs\\license.dat" : "license.dat";
#else
    const char* home = getenv("HOME");
    return home ? std::string(home) + "/.config/gcs/license.dat" : "license.dat";
#endif
}

bool iso8601_is_past(const std::string& iso) {
    if (iso.empty()) return false;
    struct tm tm = {};
    // Parse ISO8601: "2025-01-01T00:00:00.000Z"
    sscanf(iso.c_str(), "%d-%d-%dT%d:%d:%d",
           &tm.tm_year, &tm.tm_mon, &tm.tm_mday,
           &tm.tm_hour, &tm.tm_min, &tm.tm_sec);
    tm.tm_year -= 1900;
    tm.tm_mon -= 1;
#ifdef _WIN32
    time_t t = _mkgmtime(&tm);
#else
    time_t t = timegm(&tm);
#endif
    return t < time(nullptr);
}
} // anonymous namespace

LicenseClient::LicenseClient(std::string server_url, std::string public_key_pem,
                             std::string token_path)
    : server_url_(std::move(server_url)),
      public_key_pem_(public_key_pem.empty() ? EMBEDDED_PUBLIC_KEY : std::move(public_key_pem)),
      token_path_(token_path.empty() ? get_default_token_path() : std::move(token_path))
{
    hwid_ = generate_hwid();
}

bool LicenseClient::load_state_from_disk() {
    std::ifstream f(token_path_);
    if (!f.is_open()) return false;
    try {
        auto j = nlohmann::json::parse(f);
        state_.token       = j.value("token", "");
        state_.grace_until = j.value("grace_until", "");
        state_.expires_at  = j.value("expires_at", "");
        state_.serial      = j.value("serial", "");
        state_.hwid        = j.value("hwid", "");
        return !state_.token.empty();
    } catch (...) {
        return false;
    }
}

bool LicenseClient::save_state_to_disk() {
    // Ensure directory exists
    std::string dir = token_path_.substr(0, token_path_.find_last_of("/\\"));
#ifdef _WIN32
    _mkdir(dir.c_str());
#else
    system(("mkdir -p '" + dir + "' 2>/dev/null").c_str());
#endif
    std::ofstream f(token_path_);
    if (!f.is_open()) return false;
    nlohmann::json j = {
        {"token",       state_.token},
        {"grace_until", state_.grace_until},
        {"expires_at",  state_.expires_at},
        {"serial",      state_.serial},
        {"hwid",        state_.hwid},
    };
    f << j.dump(2);
    return true;
}

bool LicenseClient::delete_state_from_disk() {
    return std::remove(token_path_.c_str()) == 0;
}

LicenseStatus LicenseClient::validate_local_token() {
    auto payload = verify_license_token(state_.token, public_key_pem_);
    if (!payload) return LicenseStatus::NoLicense;

    // HWID must match this machine
    if (payload->hwid != hwid_) return LicenseStatus::NoLicense;

    if (!payload->expires_at.empty() && iso8601_is_past(payload->expires_at))
        return LicenseStatus::Expired;

    return LicenseStatus::Valid;
}

bool LicenseClient::is_grace_period_valid() const {
    return !state_.grace_until.empty() && !iso8601_is_past(state_.grace_until);
}

LicenseStatus LicenseClient::check_or_activate() {
    // 1. Load stored token
    if (!load_state_from_disk()) {
        std::cout << "No license found. Enter serial key: ";
        std::string serial;
        std::getline(std::cin, serial);
        return activate(serial);
    }

    // 2. Verify local token signature and expiry
    auto local_status = validate_local_token();
    if (local_status == LicenseStatus::Revoked || local_status == LicenseStatus::NoLicense) {
        return local_status;
    }

    // 3. Try heartbeat (online check)
    auto hb_status = heartbeat();

    if (hb_status == LicenseStatus::Valid) return LicenseStatus::Valid;

    // 4. Server unreachable — fall back to grace period
    if (hb_status == LicenseStatus::ServerError) {
        if (is_grace_period_valid()) {
            return LicenseStatus::GracePeriodActive;
        } else {
            return LicenseStatus::GracePeriodExpired;
        }
    }

    return hb_status;
}

LicenseStatus LicenseClient::activate(const std::string& serial) {
    HttpClient http(server_url_);

    nlohmann::json body = {{"serial", serial}, {"hwid", hwid_}};
    auto resp = http.post("/licenses/activate", body.dump());

    if (!resp) return LicenseStatus::ServerError;

    try {
        auto j = nlohmann::json::parse(resp->body);

        if (resp->status_code != 200) {
            std::string err = j.value("error", "");
            if (err == "LICENSE_REVOKED")        return LicenseStatus::Revoked;
            if (err == "LICENSE_EXPIRED")        return LicenseStatus::Expired;
            if (err == "MAX_DEVICES_EXCEEDED")   return LicenseStatus::GracePeriodExpired;
            return LicenseStatus::ServerError;
        }

        state_.token       = j.value("token", "");
        state_.grace_until = j.value("grace_until", "");
        state_.expires_at  = j.value("expires_at", "");
        state_.serial      = serial;
        state_.hwid        = hwid_;
        save_state_to_disk();

        return LicenseStatus::Valid;
    } catch (...) {
        return LicenseStatus::ServerError;
    }
}

LicenseStatus LicenseClient::heartbeat() {
    HttpClient http(server_url_);

    nlohmann::json body = {{"hwid", hwid_}, {"token", state_.token}};
    auto resp = http.post("/licenses/heartbeat", body.dump());

    if (!resp) return LicenseStatus::ServerError;

    try {
        auto j = nlohmann::json::parse(resp->body);

        if (resp->status_code == 200) {
            state_.grace_until = j.value("grace_until", state_.grace_until);
            save_state_to_disk();
            return LicenseStatus::Valid;
        }

        std::string err = j.value("error", "");
        if (err == "LICENSE_REVOKED") return LicenseStatus::Revoked;
        if (err == "LICENSE_EXPIRED") return LicenseStatus::Expired;
        return LicenseStatus::ServerError;
    } catch (...) {
        return LicenseStatus::ServerError;
    }
}

bool LicenseClient::deactivate() {
    HttpClient http(server_url_);
    nlohmann::json body = {{"hwid", hwid_}, {"token", state_.token}};
    auto resp = http.post("/licenses/deactivate", body.dump());

    delete_state_from_disk();
    state_ = LicenseState{};
    return resp && resp->status_code == 200;
}

} // namespace license
