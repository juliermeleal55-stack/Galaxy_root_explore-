#include "module_vermagic.h"

#include <stdio.h>
#include <stdlib.h>

static uint8_t *read_file(const char *path, size_t *size) {
    FILE *file = fopen(path, "rb");
    if (!file) return NULL;
    if (fseek(file, 0, SEEK_END) || (*size = (size_t)ftell(file), fseek(file, 0, SEEK_SET))) {
        fclose(file);
        return NULL;
    }
    uint8_t *data = malloc(*size);
    if (!data || fread(data, 1, *size, file) != *size) {
        free(data);
        fclose(file);
        return NULL;
    }
    fclose(file);
    return data;
}

int main(int argc, char **argv) {
    if (argc != 4) return 64;
    size_t source_size, output_size;
    uint8_t *source = read_file(argv[1], &source_size);
    if (!source) return 65;
    uint8_t *output;
    char error[256];
    int rc = df_rewrite_module_vermagic(source, source_size, argv[2], &output,
                                        &output_size, error, sizeof(error));
    free(source);
    if (rc) {
        fprintf(stderr, "%s\n", error);
        return 1;
    }
    FILE *file = fopen(argv[3], "wb");
    if (!file || fwrite(output, 1, output_size, file) != output_size || fclose(file)) {
        free(output);
        return 66;
    }
    free(output);
    return 0;
}
