#include <stdarg.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>

#include "reporter.h"

void reportfmt(struct Reporter *reporter, const char *format, ...) {
    (void)reporter;
    va_list args;
    va_start(args, format);
    vfprintf(stderr, format, args);
    va_end(args);
}

int find_hook_target(const char *libcxx, const char *symname,
                     uint64_t *hook_target, uint64_t *payload_target,
                     uint32_t *first_instruction, size_t shellcode_size,
                     struct Reporter *reporter);

int main(int argc, char **argv) {
    if (argc != 3 && argc != 4) return 64;
    const char *symbol = argc == 4 ? argv[3] :
        "_ZNSt3__113basic_ostreamIcNS_11char_traitsIcEEE6sentryC1ERS3_";
    struct Reporter reporter = {0};
    uint64_t hook = 0, payload = 0;
    uint32_t first = 0;
    size_t size = (size_t)strtoull(argv[2], NULL, 0);
    int rc = find_hook_target(argv[1], symbol, &hook, &payload, &first,
                              size, &reporter);
    printf("rc=%d hook=0x%llx payload=0x%llx first=0x%08x\n", rc,
           (unsigned long long)hook, (unsigned long long)payload, first);
    return rc;
}
