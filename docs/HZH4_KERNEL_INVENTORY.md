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
boot_bytes=67108864 magic=b'ANDROID!'
header_version=3
header_size=1580 kernel_size=29473280 ramdisk_size=701693 page_size=4096
extracted_kernel_bytes=29473280
```

## kernel-files

```text
/tmp/hzh4-kernel/boot/zImage: Linux kernel ARM64 boot executable Image, little-endian, 4K pages
```

## kernel-release

```text
5.4.242-32179049-abG990EXXSOHZH4
Linux version 5.4.242-32179049-abG990EXXSOHZH4 (dpi@SWDK3019) (Android (6443078 based on r383902) clang version 11.0.1 (https://android.googlesource.com/toolchain/llvm-project b397f81060ce6d701042b782172ed13bee898b79), LLD 11.0.1 (/buildbot/tmp/tmp6_m7QH b397f81060ce6d701042b782172ed13bee898b79)) #1 SMP PREEMPT Wed Aug 26 13:52:59 KST 2026
```

## selected-symbols

```text
ffffffc0102f8618 T kallsyms_lookup_name
ffffffc0102f90a4 T sprint_symbol
ffffffc01045aecc T filp_open
ffffffc01045b408 T filp_close
ffffffc01045c4b0 T kernel_write
ffffffc011f69518 T selinux_state
ffffffc011f69538 T selinux_enforcing
```

## module-imports

```text
[android/app/src/main/jni/ko/dirtyfrag-android16-5.4.ko]
present __stack_chk_fail
present __stack_chk_guard
present param_ops_charp
present printk
present sprint_symbol
[android/app/src/main/assets/kko]
present ___ratelimit
present __alloc_pages_nodemask
present __arch_copy_from_user
present __arch_copy_to_user
present __cfi_slowpath
present __check_object_size
present __close_fd
present __free_pages
present __get_task_comm
present __init_waitqueue_head
present __kmalloc
present __list_add_valid
present __list_del_entry_valid
present __mutex_init
present __put_cred
present __put_task_struct
present __rcu_read_lock
present __rcu_read_unlock
present __stack_chk_fail
present __task_pid_nr_ns
present __wake_up
present _copy_to_iter
present _raw_read_lock
present _raw_read_unlock
present _raw_spin_lock
present _raw_spin_lock_irq
present _raw_spin_lock_irqsave
present _raw_spin_unlock
present _raw_spin_unlock_irq
present _raw_spin_unlock_irqrestore
present _raw_write_lock_irq
present _raw_write_unlock_irq
present anon_inode_getfile
present arm64_const_caps_ready
present bcmp
present bin2hex
present complete
present cpu_hwcap_keys
present cpu_hwcaps
present crypto_alloc_shash
present crypto_destroy_tfm
present crypto_shash_digest
present d_path
present dentry_open
present down_read
present down_write
present fd_install
present fget
present filp_close
present filp_open
present find_next_bit
present find_vpid
present finish_wait
present fput
present full_name_hash
present generic_file_llseek
present get_pid_task
present get_random_bytes
present get_unused_fd_flags
present ihold
present init_task
present init_wait_entry
present iput
present iterate_dir
present kern_path
present kernel_read
present kernel_write
present kfree
present kfree_call_rcu
present kmalloc_caches
present kmem_cache_alloc
present kmem_cache_alloc_trace
present kmem_cache_create
present kmem_cache_free
present kmemdup
present kmemdup_nul
present kobject_del
present krealloc
present kstrdup
present kstrtoint
present kstrtouint
present ktime_get
present kvfree
present kvmalloc_node
present memchr
present memcpy
present memset
present module_put
present mutex_lock
present mutex_lock_interruptible
present mutex_unlock
present noop_llseek
present override_creds
present param_ops_bool
present param_ops_charp
present path_get
present path_put
present physvirt_offset
present prepare_to_wait_event
present printk
present proc_create
present put_unused_fd
present queue_work_on
present refcount_warn_saturate
present revert_creds
present schedule
present scnprintf
present seq_lseek
present seq_printf
present seq_read
present single_open
present single_release
present snprintf
present sprint_symbol
present sprintf
present sscanf
present strchr
present strcmp
present strcpy
present strlen
present strncmp
present strncpy_from_user
present strnlen
present strrchr
present strscpy
present strscpy_pad
present strsep
present strstr
present synchronize_rcu
present synchronize_srcu
present system_wq
present tracepoint_probe_register
present tracepoint_probe_unregister
present try_module_get
present up_read
present up_write
present vfree
present vmalloc
present wait_for_completion
```

## reader-log

```text
[+] Version string: Linux version 5.4.242-32179049-abG990EXXSOHZH4 (dpi@SWDK3019) (Android (6443078 based on r383902) clang version 11.0.1 (https://android.googlesource.com/toolchain/llvm-project b397f81060ce6d701042b782172ed13bee898b79), LLD 11.0.1 (/buildbot/tmp/tmp6_m7QH b397f81060ce6d701042b782172ed13bee898b79)) #1 SMP PREEMPT Wed Aug 26 13:52:59 KST 2026
[+]   Other related strings containing the version number: [b'5.4.242-32179049-abG990EXXSOHZH4', b'/lib/firmware/5.4.242-32179049-abG990EXXSOHZH4', b'/lib/firmware/updates/5.4.242-32179049-abG990EXXSOHZH4', b'Linux version 5.4.242-32179049-abG990EXXSOHZH4 (dpi@SWDK3019) (Android (6443078 based on r383902) clang version 11.0.1 (https://android.googlesource.com/toolchain/llvm-project b397f81060ce6d701042b782172ed13bee898b79), LLD 11.0.1 (/buildbot/tmp/tmp6_m7QH b397f81060ce6d701042b782172ed13bee898b79)) #1 SMP PREEMPT Wed Aug 26 13:52:59 KST 2026', b'5.4.242-32179049-abG990EXXSOHZH4 SMP preempt mod_unload modversions aarch64', b'5.4.242-32179049-abG990EXXSOHZH4']
[+]   Architecture string: mod_unload modversions aarch64
[+] Guessed architecture: aarch64 successfully in 0.00 seconds
[+] Kernel found in database
[+]   Read kernel source: https://git.kernel.org/pub/scm/linux/kernel/git/torvalds/linux.git/tree/?id=v5.4
[+]   Download kernel: https://git.kernel.org/pub/scm/linux/kernel/git/torvalds/linux.git/snapshot/v5.4.tar.gz
[+]   Kernel release date: 2019-11-24
[+]   Interesting files:
[~]     - kernel/kallsyms.c: https://git.kernel.org/pub/scm/linux/kernel/git/torvalds/linux.git/tree/kernel/kallsyms.c?id=v5.4
[~]     - scripts/kallsyms.c: https://git.kernel.org/pub/scm/linux/kernel/git/torvalds/linux.git/tree/scripts/kallsyms.c?id=v5.4
[~]     - include/linux/elf.h: https://git.kernel.org/pub/scm/linux/kernel/git/torvalds/linux.git/tree/include/linux/elf.h?id=v5.4
[~]     - include/uapi/linux/elf-em.h: https://git.kernel.org/pub/scm/linux/kernel/git/torvalds/linux.git/tree/include/uapi/linux/elf-em.h?id=v5.4
[~]     - include/uapi/linux/elf.h: https://git.kernel.org/pub/scm/linux/kernel/git/torvalds/linux.git/tree/include/uapi/linux/elf.h?id=v5.4
[~]     - Documentation/process/changes.rst: https://git.kernel.org/pub/scm/linux/kernel/git/torvalds/linux.git/tree/Documentation/process/changes.rst?id=v5.4
[+]   Architecture arm64 (EM_AARCH64) supports 64-bit, big-endian, little-endian
[~]     - Documentation/arm64/booting.rst: https://git.kernel.org/pub/scm/linux/kernel/git/torvalds/linux.git/tree/Documentation/arm64/booting.rst?id=v5.4
[~]     - arch/arm64/kernel/vmlinux.lds.S: https://git.kernel.org/pub/scm/linux/kernel/git/torvalds/linux.git/tree/arch/arm64/kernel/vmlinux.lds.S?id=v5.4
[~]     - arch/arm64/kernel/head.S: https://git.kernel.org/pub/scm/linux/kernel/git/torvalds/linux.git/tree/arch/arm64/kernel/head.S?id=v5.4
[~]     - arch/arm64/kernel/Makefile: https://git.kernel.org/pub/scm/linux/kernel/git/torvalds/linux.git/tree/arch/arm64/kernel/Makefile?id=v5.4
[~]     - arch/arm64/boot/Makefile: https://git.kernel.org/pub/scm/linux/kernel/git/torvalds/linux.git/tree/arch/arm64/boot/Makefile?id=v5.4
[~]     - arch/arm64/include/asm/elf.h: https://git.kernel.org/pub/scm/linux/kernel/git/torvalds/linux.git/tree/arch/arm64/include/asm/elf.h?id=v5.4
[+]   Suggested build environment: docker run -it debian/eol:buster (Debian 10.0 "Buster" released 2019-07-06)
[+] Found kallsyms_token_table at file offset 0x01602090
[+] Found kallsyms_token_index at file offset 0x016023e8
[+] Found kallsyms_markers at file offset 0x01601880
[+] Found kallsyms_names at file offset 0x013430e0 (131910 symbols)
[+] Found kallsyms_num_syms at file offset 0x013430d8
[!] WARNING: Less than half (0%) of offsets are negative
             You may want to re-run this utility, overriding the relative base
[!] WARNING: More than half (100%) of offsets look like absolute addresses
[!]          You may want to re-run this utility, overriding the relative base
[+] Note: sometimes there is junk at the beginning of the kernel, and the load address is not the guessed
          base address. You may need to play around with different load addresses to get everything
          to line up. There may be some decent tables in the kernel with known patterns that could be
          used to line things up heuristically, but this has not been explored this yet.
[+] Negative offsets overall: 0 %
[+] Null addresses overall: 0 %
[+] Found kallsyms_offsets at file offset 0x012c23b8
[+] Guessed the base address using the first_symbol_virtual_address fallback heuristic (ffffffc010080000)
[+] Reconstructing ELF with guessed base address (ffffffc010080000)
[+] Successfully wrote the new ELF kernel to /tmp/hzh4-kernel/vmlinux.elf
```
