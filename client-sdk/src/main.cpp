#include "license_client.h"
#include <iostream>
#include <cstdlib>

int main(int argc, char* argv[]) {
    const char* server_url = std::getenv("LICENSE_SERVER_URL");
    if (!server_url) {
        server_url = "https://license.example.com/api";
    }

    // Public key is embedded in the binary via license_client.cpp
    license::LicenseClient client(server_url, "");

    auto status = client.check_or_activate();

    switch (status) {
        case license::LicenseStatus::Valid:
            std::cout << "[LICENSE] Valid — launching GCS\n";
            // TODO: start main application here
            return 0;

        case license::LicenseStatus::GracePeriodActive:
            std::cout << "[LICENSE] Server unreachable — running in grace period until "
                      << client.state().grace_until << "\n";
            // TODO: start main application here
            return 0;

        case license::LicenseStatus::GracePeriodExpired:
            std::cerr << "[LICENSE] Grace period expired and server is unreachable. "
                         "Please connect to the internet to validate your license.\n";
            return 1;

        case license::LicenseStatus::Revoked:
            std::cerr << "[LICENSE] This license has been revoked. "
                         "Contact support for assistance.\n";
            return 1;

        case license::LicenseStatus::Expired:
            std::cerr << "[LICENSE] This license has expired. Please renew your license.\n";
            return 1;

        case license::LicenseStatus::NoLicense:
            std::cerr << "[LICENSE] No valid license found.\n";
            return 1;

        case license::LicenseStatus::ServerError:
            std::cerr << "[LICENSE] Cannot reach license server.\n";
            return 1;
    }

    return 1;
}
