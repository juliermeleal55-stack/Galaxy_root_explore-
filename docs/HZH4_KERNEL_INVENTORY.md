# HZH4 kernel inventory

Read-only inspection of the public `G990EXXSOHZH4_kernel.tar` from:
https://github.com/saadelasfur/proprietary_vendor_samsung_r9x/releases/tag/G990EXXSOHZH4_ZTO

No kernel, boot image, firmware, or other proprietary binary is included in this repository.
Symbol presence in a recovered image is evidence for research, not proof of runtime ABI/CFI/DEFEX compatibility.

## tar-members

```text
-rw-r--r-- runner/runner 20262822 2026-08-26 05:45 boot.img.lz4
-rw-r--r-- runner/runner   241646 2026-08-26 05:48 dtbo.img.lz4
-rw-r--r-- runner/runner 11702817 2026-08-26 05:48 vendor_boot.img.lz4
```

## extracted-files

```text
241646 dtbo.img.lz4
8388608 dtbo.img
11702817 vendor_boot.img.lz4
20262822 boot.img.lz4
67108864 boot.img
67108864 vendor_boot.img
```

## boot-header

```text
/tmp/hzh4-kernel/unpack/boot.img: Image page size is null
/tmp/hzh4-kernel/unpack/boot.img: not a valid Android Boot Image.

```

## kernel-files

```text
```

## kernel-release

```text
```

## selected-symbols

```text
```

## module-imports

```text
```

## reader-log

```text
/tmp/hzh4-kernel/unpack/boot.img: Image page size is null
/tmp/hzh4-kernel/unpack/boot.img: not a valid Android Boot Image.

vmlinux-to-elf could not recover a symbolized ELF; see reader log.
```
