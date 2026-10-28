cmake_minimum_required(VERSION 3.22)
project(exp_hzh4)
enable_language(ASM)

set(CMAKE_ASM_FLAGS "${CMAKE_ASM_FLAGS} -I${CMAKE_SOURCE_DIR}")
set(CMAKE_C_FLAGS "${CMAKE_C_FLAGS} ${C_FLAGS} -I${CMAKE_SOURCE_DIR} -Wall -Wextra -fno-stack-protector -fomit-frame-pointer")

set(SPLICEHELPER "${CMAKE_CURRENT_SOURCE_DIR}/splicehelper")
add_custom_command(
    OUTPUT "${SPLICEHELPER}"
    COMMAND "${CMAKE_C_COMPILER}"
            --target=${CMAKE_C_COMPILER_TARGET}
            --sysroot=${CMAKE_SYSROOT}
            "${CMAKE_CURRENT_SOURCE_DIR}/splicehelper.c"
            -o "${SPLICEHELPER}"
            -nodefaultlibs -nostartfiles -ffreestanding -static
    COMMAND "${CMAKE_STRIP}" "${SPLICEHELPER}"
    DEPENDS "${CMAKE_CURRENT_SOURCE_DIR}/splicehelper.c"
    COMMENT "Building splicehelper"
)
add_custom_target(splicehelper_bin DEPENDS "${SPLICEHELPER}")

# The V12 APK contains only the exact HZH4 executor and its single derived
# Android 16 / 5.4 df_self image. No other native root target is packaged.
add_library(exp_hzh4 SHARED exp_hzh4.c libbase_hzh4.S elf_parser.c)
add_dependencies(exp_hzh4 splicehelper_bin)
set_source_files_properties(exp_hzh4.c PROPERTIES OBJECT_DEPENDS
    "${CMAKE_SOURCE_DIR}/ko/dirtyfrag-android16-5.4.ko;${CMAKE_SOURCE_DIR}/splicehelper")

target_link_libraries(exp_hzh4 log)
target_link_options(exp_hzh4 PRIVATE -Wl,-z,max-page-size=16384)
