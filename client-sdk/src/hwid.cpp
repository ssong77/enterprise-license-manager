#include "hwid.h"
#include <openssl/evp.h>
#include <sstream>
#include <iomanip>
#include <fstream>
#include <array>

#ifdef _WIN32
#include <windows.h>
#include <intrin.h>
#include <iphlpapi.h>
#pragma comment(lib, "iphlpapi.lib")
#else
#include <ifaddrs.h>
#include <net/if.h>
#include <sys/ioctl.h>
#include <net/ethernet.h>
#include <netpacket/packet.h>
#include <arpa/inet.h>
#endif

namespace license {

namespace {

std::string sha256_hex(const std::string& input) {
    unsigned char hash[EVP_MAX_MD_SIZE];
    unsigned int hash_len = 0;

    EVP_MD_CTX* ctx = EVP_MD_CTX_new();
    EVP_DigestInit_ex(ctx, EVP_sha256(), nullptr);
    EVP_DigestUpdate(ctx, input.data(), input.size());
    EVP_DigestFinal_ex(ctx, hash, &hash_len);
    EVP_MD_CTX_free(ctx);

    std::ostringstream oss;
    for (unsigned int i = 0; i < hash_len; i++) {
        oss << std::hex << std::setw(2) << std::setfill('0') << (int)hash[i];
    }
    return oss.str();
}

std::string read_file_trimmed(const std::string& path) {
    std::ifstream f(path);
    if (!f.is_open()) return "";
    std::string content((std::istreambuf_iterator<char>(f)),
                         std::istreambuf_iterator<char>());
    while (!content.empty() && (content.back() == '\n' || content.back() == '\r' || content.back() == ' '))
        content.pop_back();
    return content;
}

#ifdef __linux__

std::string get_product_uuid() {
    return read_file_trimmed("/sys/class/dmi/id/product_uuid");
}

std::string get_disk_serial() {
    // Try common disk-by-id paths
    const std::vector<std::string> candidates = {
        "/dev/disk/by-id/",
    };
    // Use first entry from the directory listing (simplified)
    FILE* pipe = popen("ls /dev/disk/by-id/ 2>/dev/null | grep -v 'part' | head -1", "r");
    if (!pipe) return "unknown-disk";
    char buf[256] = {};
    fgets(buf, sizeof(buf), pipe);
    pclose(pipe);
    std::string result(buf);
    while (!result.empty() && (result.back() == '\n' || result.back() == '\r'))
        result.pop_back();
    return result.empty() ? "unknown-disk" : result;
}

std::string get_primary_mac() {
    struct ifaddrs* ifaddr = nullptr;
    if (getifaddrs(&ifaddr) == -1) return "00:00:00:00:00:00";

    std::string result = "00:00:00:00:00:00";
    for (struct ifaddrs* ifa = ifaddr; ifa != nullptr; ifa = ifa->ifa_next) {
        if (!ifa->ifa_addr || ifa->ifa_addr->sa_family != AF_PACKET) continue;
        std::string name(ifa->ifa_name);
        if (name == "lo") continue;

        auto* sll = reinterpret_cast<struct sockaddr_ll*>(ifa->ifa_addr);
        if (sll->sll_halen == 6) {
            char mac[18];
            snprintf(mac, sizeof(mac), "%02x:%02x:%02x:%02x:%02x:%02x",
                     sll->sll_addr[0], sll->sll_addr[1], sll->sll_addr[2],
                     sll->sll_addr[3], sll->sll_addr[4], sll->sll_addr[5]);
            result = mac;
            break;
        }
    }
    freeifaddrs(ifaddr);
    return result;
}

#elif defined(_WIN32)

std::string get_cpu_id() {
    int info[4] = {};
    __cpuid(info, 1);
    std::ostringstream oss;
    oss << std::hex << info[0] << info[3];
    return oss.str();
}

std::string get_disk_serial() {
    // WMI query via PowerShell for simplicity in non-enterprise build
    FILE* pipe = _popen(
        "powershell -Command \"(Get-WmiObject Win32_DiskDrive | Select-Object -First 1).SerialNumber\" 2>nul",
        "r");
    if (!pipe) return "unknown-disk";
    char buf[256] = {};
    fgets(buf, sizeof(buf), pipe);
    _pclose(pipe);
    std::string result(buf);
    while (!result.empty() && (result.back() == '\n' || result.back() == '\r' || result.back() == ' '))
        result.pop_back();
    return result.empty() ? "unknown-disk" : result;
}

std::string get_primary_mac() {
    IP_ADAPTER_INFO adapterInfo[16];
    DWORD bufLen = sizeof(adapterInfo);
    if (GetAdaptersInfo(adapterInfo, &bufLen) != ERROR_SUCCESS)
        return "00:00:00:00:00:00";

    char mac[18];
    PIP_ADAPTER_INFO adapter = adapterInfo;
    snprintf(mac, sizeof(mac), "%02x:%02x:%02x:%02x:%02x:%02x",
             adapter->Address[0], adapter->Address[1], adapter->Address[2],
             adapter->Address[3], adapter->Address[4], adapter->Address[5]);
    return mac;
}

#endif

} // anonymous namespace

std::string generate_hwid() {
#ifdef __linux__
    const std::string cpu_or_uuid = get_product_uuid();
#elif defined(_WIN32)
    const std::string cpu_or_uuid = get_cpu_id();
#else
    const std::string cpu_or_uuid = "unsupported-platform";
#endif

    const std::string disk = get_disk_serial();

#if defined(__linux__) || defined(_WIN32)
    const std::string mac = get_primary_mac();
#else
    const std::string mac = "00:00:00:00:00:00";
#endif

    const std::string fingerprint = cpu_or_uuid + ":" + disk + ":" + mac;
    return sha256_hex(fingerprint);
}

} // namespace license
