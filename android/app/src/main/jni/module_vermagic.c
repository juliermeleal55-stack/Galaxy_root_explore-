#include "module_vermagic.h"

#include <elf.h>
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static void set_error(char *error, size_t error_size, const char *format, ...) {
    if (!error || !error_size) return;
    va_list args;
    va_start(args, format);
    vsnprintf(error, error_size, format, args);
    va_end(args);
}

static int range_valid(size_t offset, size_t length, size_t total) {
    return offset <= total && length <= total - offset;
}

static int size_from_u64(uint64_t value, size_t *result) {
    if (value > (uint64_t)SIZE_MAX) return 0;
    *result = (size_t)value;
    return 1;
}

static const char *section_name(const Elf64_Ehdr *elf,
                                const Elf64_Shdr *sections,
                                const uint8_t *source, size_t source_size,
                                const Elf64_Shdr *section) {
    size_t names_offset, names_size;
    const Elf64_Shdr *names = &sections[elf->e_shstrndx];
    if (!size_from_u64(names->sh_offset, &names_offset) ||
        !size_from_u64(names->sh_size, &names_size) ||
        !range_valid(names_offset, names_size, source_size) ||
        section->sh_name >= names_size) return NULL;
    const char *start = (const char *)source + names_offset + section->sh_name;
    size_t remaining = names_size - section->sh_name;
    return memchr(start, '\0', remaining) ? start : NULL;
}

static int valid_release(const char *release) {
    if (!release || !release[0] || strlen(release) > 127) return 0;
    for (const unsigned char *p = (const unsigned char *)release; *p; p++) {
        if ((*p >= 'a' && *p <= 'z') || (*p >= 'A' && *p <= 'Z') ||
            (*p >= '0' && *p <= '9') || *p == '.' || *p == '_' ||
            *p == '-' || *p == '+') continue;
        return 0;
    }
    return 1;
}

int df_rewrite_module_vermagic(const uint8_t *source, size_t source_size,
                               const char *release, uint8_t **output,
                               size_t *output_size, char *error,
                               size_t error_size) {
    if (output) *output = NULL;
    if (output_size) *output_size = 0;
    if (error && error_size) error[0] = '\0';
    if (!source || !output || !output_size || !valid_release(release)) {
        set_error(error, error_size, "invalid module buffer or kernel release");
        return -1;
    }
    if (source_size < sizeof(Elf64_Ehdr) || source_size > 16 * 1024 * 1024 ||
        memcmp(source, ELFMAG, SELFMAG) != 0 ||
        source[EI_CLASS] != ELFCLASS64 || source[EI_DATA] != ELFDATA2LSB ||
        source[EI_VERSION] != EV_CURRENT) {
        set_error(error, error_size, "module is not little-endian ELF64");
        return -1;
    }

    Elf64_Ehdr elf;
    memcpy(&elf, source, sizeof(elf));
    if (elf.e_type != ET_REL || elf.e_machine != EM_AARCH64 ||
        elf.e_shentsize != sizeof(Elf64_Shdr) || !elf.e_shnum ||
        elf.e_shstrndx >= elf.e_shnum) {
        set_error(error, error_size, "module is not a supported AArch64 relocatable ELF");
        return -1;
    }
    size_t table_offset, table_size;
    if (!size_from_u64(elf.e_shoff, &table_offset)) {
        set_error(error, error_size, "invalid ELF section table size");
        return -1;
    }
    table_size = (size_t)elf.e_shnum * sizeof(Elf64_Shdr);
    if (!range_valid(table_offset, table_size, source_size)) {
        set_error(error, error_size, "truncated ELF section table");
        return -1;
    }
    const Elf64_Shdr *sections = (const Elf64_Shdr *)(source + table_offset);
    size_t modinfo_index = SIZE_MAX;
    int empty_versions = 0;
    for (size_t i = 0; i < elf.e_shnum; i++) {
        const char *name = section_name(&elf, sections, source, source_size, &sections[i]);
        if (!name) {
            set_error(error, error_size, "invalid ELF section name");
            return -1;
        }
        if (strcmp(name, ".modinfo") == 0) {
            if (modinfo_index != SIZE_MAX) {
                set_error(error, error_size, "multiple .modinfo sections");
                return -1;
            }
            modinfo_index = i;
        } else if (strcmp(name, "__versions") == 0) {
            if (sections[i].sh_size != 0) {
                set_error(error, error_size, "module has symbol CRC entries; rewrite refused");
                return -1;
            }
            empty_versions = 1;
        }
    }
    if (modinfo_index == SIZE_MAX || !empty_versions) {
        set_error(error, error_size, "module lacks .modinfo or empty __versions");
        return -1;
    }

    const Elf64_Shdr *modinfo = &sections[modinfo_index];
    size_t old_offset, old_size;
    if (!size_from_u64(modinfo->sh_offset, &old_offset) ||
        !size_from_u64(modinfo->sh_size, &old_size) ||
        !range_valid(old_offset, old_size, source_size)) {
        set_error(error, error_size, "invalid .modinfo range");
        return -1;
    }
    const uint8_t *old = source + old_offset;
    size_t replacement_size = sizeof("vermagic=") + strlen(release);
    size_t capacity = old_size + replacement_size + 1;
    uint8_t *new_modinfo = malloc(capacity);
    if (!new_modinfo) {
        set_error(error, error_size, "out of memory for .modinfo");
        return -1;
    }

    size_t old_position = 0, new_size = 0;
    int replacements = 0;
    while (old_position < old_size) {
        const uint8_t *nul = memchr(old + old_position, 0, old_size - old_position);
        if (!nul) {
            free(new_modinfo);
            set_error(error, error_size, "unterminated .modinfo entry");
            return -1;
        }
        size_t entry_size = (size_t)(nul - (old + old_position));
        const uint8_t *entry = old + old_position;
        if (entry_size) {
            if (entry_size >= sizeof("vermagic=") - 1 &&
                memcmp(entry, "vermagic=", sizeof("vermagic=") - 1) == 0) {
                int written = snprintf((char *)new_modinfo + new_size,
                                       capacity - new_size, "vermagic=%s", release);
                if (written < 0 || (size_t)written >= capacity - new_size) {
                    free(new_modinfo);
                    set_error(error, error_size, "replacement .modinfo overflow");
                    return -1;
                }
                new_size += (size_t)written + 1;
                replacements++;
            } else {
                if (entry_size + 1 > capacity - new_size) {
                    free(new_modinfo);
                    set_error(error, error_size, "replacement .modinfo capacity exceeded");
                    return -1;
                }
                memcpy(new_modinfo + new_size, entry, entry_size + 1);
                new_size += entry_size + 1;
            }
        }
        old_position += entry_size + 1;
    }
    if (replacements != 1 || !new_size) {
        free(new_modinfo);
        set_error(error, error_size, "expected exactly one vermagic entry");
        return -1;
    }

    size_t alignment;
    if (!size_from_u64(modinfo->sh_addralign, &alignment)) alignment = 1;
    if (!alignment) alignment = 1;
    if (alignment > 4096 || (alignment & (alignment - 1)) != 0 ||
        source_size > SIZE_MAX - (alignment - 1)) {
        free(new_modinfo);
        set_error(error, error_size, "invalid .modinfo alignment");
        return -1;
    }
    size_t new_offset = (source_size + alignment - 1) & ~(alignment - 1);
    if (new_size > SIZE_MAX - new_offset) {
        free(new_modinfo);
        set_error(error, error_size, "derived module size overflow");
        return -1;
    }
    size_t derived_size = new_offset + new_size;
    uint8_t *derived = calloc(1, derived_size);
    if (!derived) {
        free(new_modinfo);
        set_error(error, error_size, "out of memory for derived module");
        return -1;
    }
    memcpy(derived, source, source_size);
    memcpy(derived + new_offset, new_modinfo, new_size);
    free(new_modinfo);

    Elf64_Shdr *derived_modinfo = (Elf64_Shdr *)(derived + table_offset +
                                                modinfo_index * sizeof(Elf64_Shdr));
    derived_modinfo->sh_offset = new_offset;
    derived_modinfo->sh_size = new_size;
    *output = derived;
    *output_size = derived_size;
    return 0;
}
