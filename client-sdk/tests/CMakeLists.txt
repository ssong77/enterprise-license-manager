include(FetchContent)
FetchContent_Declare(
  googletest
  URL https://github.com/google/googletest/archive/v1.14.0.zip
)
set(gtest_force_shared_crt ON CACHE BOOL "" FORCE)
FetchContent_MakeAvailable(googletest)

add_executable(license_tests
  test_hwid.cpp
  test_jwt_verifier.cpp
)

target_link_libraries(license_tests PRIVATE
  license_client
  GTest::gtest_main
)

include(GoogleTest)
gtest_discover_tests(license_tests)
