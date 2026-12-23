#include <cstdint>

extern "C" {

int32_t quant_percent_milli(int32_t value, int32_t total) {
    if (total == 0) {
        return 0;
    }

    const int64_t scaled = static_cast<int64_t>(value) * 100000;
    return static_cast<int32_t>(scaled / total);
}

}
