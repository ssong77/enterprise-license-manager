#include "jwt_verifier.h"
#include <openssl/evp.h>
#include <openssl/pem.h>
#include <openssl/rsa.h>
#include <openssl/bio.h>
#include <nlohmann/json.hpp>
#include <sstream>
#include <vector>
#include <stdexcept>

namespace license {

namespace {

// Base64url decode (no padding required)
std::vector<unsigned char> base64url_decode(const std::string& input) {
    std::string b64 = input;
    // Convert base64url to base64
    for (char& c : b64) {
        if (c == '-') c = '+';
        else if (c == '_') c = '/';
    }
    // Add padding
    while (b64.size() % 4 != 0) b64 += '=';

    std::vector<unsigned char> out(b64.size());
    BIO* b64bio = BIO_new(BIO_f_base64());
    BIO* mem = BIO_new_mem_buf(b64.data(), static_cast<int>(b64.size()));
    BIO_push(b64bio, mem);
    BIO_set_flags(b64bio, BIO_FLAGS_BASE64_NO_NL);

    int len = BIO_read(b64bio, out.data(), static_cast<int>(out.size()));
    BIO_free_all(b64bio);

    if (len < 0) return {};
    out.resize(len);
    return out;
}

std::vector<std::string> split_token(const std::string& token) {
    std::vector<std::string> parts;
    std::istringstream ss(token);
    std::string part;
    while (std::getline(ss, part, '.')) {
        parts.push_back(part);
    }
    return parts;
}

} // anonymous namespace

std::optional<LicensePayload> verify_license_token(
    const std::string& token,
    const std::string& public_key_pem)
{
    auto parts = split_token(token);
    if (parts.size() != 3) return std::nullopt;

    const std::string& header_b64 = parts[0];
    const std::string& payload_b64 = parts[1];
    const std::string& sig_b64 = parts[2];

    // Decode signature
    auto sig_bytes = base64url_decode(sig_b64);
    if (sig_bytes.empty()) return std::nullopt;

    // The signing input is "header.payload" (ASCII)
    std::string signing_input = header_b64 + "." + payload_b64;

    // Load RSA public key
    BIO* bio = BIO_new_mem_buf(public_key_pem.data(), static_cast<int>(public_key_pem.size()));
    EVP_PKEY* pkey = PEM_read_bio_PUBKEY(bio, nullptr, nullptr, nullptr);
    BIO_free(bio);

    if (!pkey) return std::nullopt;

    // Verify RS256 signature
    EVP_MD_CTX* ctx = EVP_MD_CTX_new();
    bool valid = false;

    if (EVP_DigestVerifyInit(ctx, nullptr, EVP_sha256(), nullptr, pkey) == 1) {
        if (EVP_DigestVerifyUpdate(ctx, signing_input.data(), signing_input.size()) == 1) {
            valid = (EVP_DigestVerifyFinal(ctx, sig_bytes.data(), sig_bytes.size()) == 1);
        }
    }

    EVP_MD_CTX_free(ctx);
    EVP_PKEY_free(pkey);

    if (!valid) return std::nullopt;

    // Decode and parse payload
    auto payload_bytes = base64url_decode(payload_b64);
    if (payload_bytes.empty()) return std::nullopt;

    try {
        auto j = nlohmann::json::parse(
            std::string(payload_bytes.begin(), payload_bytes.end()));

        LicensePayload lp;
        lp.serial     = j.value("serial", "");
        lp.hwid       = j.value("hwid", "");
        lp.expires_at = j.value("expires_at", "");
        lp.issued_at  = j.value("issued_at", "");
        return lp;
    } catch (...) {
        return std::nullopt;
    }
}

} // namespace license
