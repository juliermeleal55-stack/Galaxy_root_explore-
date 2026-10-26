#ifndef GALAXY_MODULE_VERMAGIC_H
#define GALAXY_MODULE_VERMAGIC_H

#include <stddef.h>
#include <stdint.h>

/*
 * Return a new ELF module buffer whose .modinfo vermagic is release.
 * The original module is never modified. All sections except .modinfo retain
 * their original offsets and bytes; the replacement .modinfo is appended.
 * The caller owns *output and must free it.
 */
int df_rewrite_module_vermagic(const uint8_t *source, size_t source_size,
                               const char *release, uint8_t **output,
                               size_t *output_size, char *error,
                               size_t error_size);

#endif
