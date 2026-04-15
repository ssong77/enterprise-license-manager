#pragma once
#include <string>
#include <optional>
#include <map>

namespace license {

struct HttpResponse {
    int status_code;
    std::string body;
};

class HttpClient {
public:
    explicit HttpClient(std::string base_url);

    std::optional<HttpResponse> post(
        const std::string& path,
        const std::string& json_body,
        int timeout_seconds = 10
    );

private:
    std::string base_url_;
};

} // namespace license
