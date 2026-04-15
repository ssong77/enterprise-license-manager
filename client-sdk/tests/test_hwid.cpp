#include <gtest/gtest.h>
#include "hwid.h"

TEST(HwidTest, GeneratesNonEmptyString) {
    std::string hwid = license::generate_hwid();
    EXPECT_FALSE(hwid.empty());
}

TEST(HwidTest, IsExactly64HexChars) {
    std::string hwid = license::generate_hwid();
    EXPECT_EQ(hwid.size(), 64u);
    for (char c : hwid) {
        EXPECT_TRUE(std::isxdigit(c)) << "Non-hex character: " << c;
    }
}

TEST(HwidTest, IsDeterministicAcrossCalls) {
    std::string h1 = license::generate_hwid();
    std::string h2 = license::generate_hwid();
    EXPECT_EQ(h1, h2) << "HWID must be stable for the same hardware";
}
