#pragma once
#include <string>

namespace license {

/**
 * Generates a hardware fingerprint as a SHA-256 hex string.
 *
 * Linux:  SHA256(product_uuid + ":" + disk_serial + ":" + mac_address)
 * Windows: SHA256(cpu_id + ":" + disk_serial + ":" + mac_address)
 *
 * Returns empty string on failure.
 */
std::string generate_hwid();

} // namespace license
