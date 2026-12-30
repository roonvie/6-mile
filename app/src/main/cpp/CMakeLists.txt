cmake_minimum_required(VERSION 3.22.1)
project(sixmile_coach CXX C)

# llama.cpp is cloned here by CI (and by hand for local builds); it is not committed.
set(BUILD_SHARED_LIBS OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_COMMON OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_TESTS OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_TOOLS OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_SERVER OFF CACHE BOOL "" FORCE)
set(LLAMA_CURL OFF CACHE BOOL "" FORCE)
set(GGML_OPENMP OFF CACHE BOOL "" FORCE)
set(GGML_LLAMAFILE OFF CACHE BOOL "" FORCE)
set(GGML_NATIVE OFF CACHE BOOL "" FORCE)
set(GGML_CPU_ARM_ARCH "armv8.2-a+dotprod" CACHE STRING "" FORCE)

add_subdirectory(llama.cpp ${CMAKE_CURRENT_BINARY_DIR}/llama.cpp-build)

add_library(coach SHARED coach_jni.cpp)
target_compile_features(coach PRIVATE cxx_std_17)
target_link_libraries(coach PRIVATE llama ggml log android)
# Android 15+ requires 16 KB aligned native libraries.
target_link_options(coach PRIVATE -Wl,-z,max-page-size=16384)
