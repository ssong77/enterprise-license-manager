cmake_minimum_required(VERSION 3.15)
project(LicenseClient VERSION 1.0.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Find dependencies
find_package(OpenSSL REQUIRED)
find_package(CURL REQUIRED)

# nlohmann/json via FetchContent
include(FetchContent)
FetchContent_Declare(
  nlohmann_json
  URL https://github.com/nlohmann/json/releases/download/v3.11.3/json.hpp
  DOWNLOAD_NO_EXTRACT TRUE
  DOWNLOAD_DIR ${CMAKE_BINARY_DIR}/include/nlohmann
)
FetchContent_MakeAvailable(nlohmann_json)

# Main library
add_library(license_client STATIC
  src/hwid.cpp
  src/jwt_verifier.cpp
  src/license_client.cpp
  src/http_client.cpp
)

target_include_directories(license_client PUBLIC
  include
  ${CMAKE_BINARY_DIR}/include
  ${OPENSSL_INCLUDE_DIR}
  ${CURL_INCLUDE_DIRS}
)

target_link_libraries(license_client PUBLIC
  OpenSSL::SSL
  OpenSSL::Crypto
  CURL::libcurl
)

# Tests
enable_testing()
add_subdirectory(tests)

# Example executable
add_executable(license_demo src/main.cpp)
target_link_libraries(license_demo PRIVATE license_client)
