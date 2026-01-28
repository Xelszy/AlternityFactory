#!/usr/bin/env python3
# build rust cmi for python ffi
# usage: python scripts/build_rust_engine.py --target linux


import argparse
import os
import platform
import subprocess
import sys
import shutil
from pathlib import Path
from typing import Optional, Tuple


RUST_PROJECT_DIR = Path(__file__).parent.parent / "rust_cmi_engine"
OUTPUT_DIR = RUST_PROJECT_DIR / "target" / "release"

class Colors:
    HEADER = '\033[95m'
    OKBLUE = '\033[94m'
    OKCYAN = '\033[96m'
    OKGREEN = '\033[92m'
    WARNING = '\033[93m'
    FAIL = '\033[91m'
    ENDC = '\033[0m'
    BOLD = '\033[1m'

def print_header(msg: str):
    print(f"\n{Colors.HEADER}{Colors.BOLD}{'='*60}{Colors.ENDC}")
    print(f"{Colors.HEADER}{Colors.BOLD}{msg}{Colors.ENDC}")
    print(f"{Colors.HEADER}{Colors.BOLD}{'='*60}{Colors.ENDC}\n")

def print_success(msg: str):
    print(f"{Colors.OKGREEN}✅ {msg}{Colors.ENDC}")

def print_error(msg: str):
    print(f"{Colors.FAIL}❌ {msg}{Colors.ENDC}", file=sys.stderr)

def print_warning(msg: str):
    print(f"{Colors.WARNING}⚠️  {msg}{Colors.ENDC}")

def print_info(msg: str):
    print(f"{Colors.OKCYAN}ℹ️  {msg}{Colors.ENDC}")

def check_rust_installed() -> bool:

    """Check if Rust toolchain is installed"""
    try:
        result = subprocess.run(
            ["cargo", "--version"],
            capture_output=True,
            text=True,
            check=False
        )
        if result.returncode == 0:
            version = result.stdout.strip()
            print_success(f"Rust installed: {version}")
            return True
    except FileNotFoundError:
        pass
    
    print_error("Rust not found!")
    print_info("Install from: https://rustup.rs/")
    print_info("Or run: curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh")
    return False

def check_docker_installed() -> bool:
    """Check if Docker is installed (for cross-compilation)"""
    try:
        result = subprocess.run(
            ["docker", "--version"],
            capture_output=True,
            text=True,
            check=False
        )
        if result.returncode == 0:
            version = result.stdout.strip()
            print_success(f"Docker installed: {version}")
            return True
    except FileNotFoundError:
        pass
    
    print_warning("Docker not found (required for Linux cross-compilation)")
    return False

# ============================================================================
# BUILD FUNCTIONS
# ============================================================================

def build_native(release: bool = True) -> Tuple[bool, Optional[Path]]:
    """Build for native platform (Windows/Linux/Mac)"""
    print_header("Building for Native Platform")
    
    cmd = ["cargo", "build"]
    if release:
        cmd.append("--release")
    
    print_info(f"Running: {' '.join(cmd)}")
    print_info(f"Working directory: {RUST_PROJECT_DIR}")
    
    try:
        result = subprocess.run(
            cmd,
            cwd=RUST_PROJECT_DIR,
            check=True,
            capture_output=False
        )
        
        # Determine output file extension
        system = platform.system()
        if system == "Windows":
            lib_name = "cmi_core.pyd"
        elif system == "Darwin":  # macOS
            lib_name = "libcmi_core.dylib"
        else:  # Linux
            lib_name = "libcmi_core.so"
        
        output_file = OUTPUT_DIR / lib_name
        
        if output_file.exists():
            print_success(f"Build successful!")
            print_info(f"Output: {output_file}")
            print_info(f"Size: {output_file.stat().st_size / 1024:.1f} KB")
            return True, output_file
        else:
            print_error(f"Build completed but output not found: {output_file}")
            return False, None
            
    except subprocess.CalledProcessError as e:
        print_error(f"Build failed with exit code {e.returncode}")
        return False, None
    except Exception as e:
        print_error(f"Unexpected error: {e}")
        return False, None

def build_linux_docker(release: bool = True) -> Tuple[bool, Optional[Path]]:
    """Build for Linux using Docker cross-compilation"""
    print_header("Building for Linux (Docker Cross-Compilation)")
    
    if not check_docker_installed():
        print_error("Docker is required for Linux cross-compilation")
        print_info("Install Docker Desktop: https://www.docker.com/products/docker-desktop")
        return False, None
    
    # Convert Windows path to Unix-style for Docker
    project_path = str(RUST_PROJECT_DIR.resolve()).replace('\\', '/')
    if project_path[1] == ':':  # Windows drive letter
        project_path = f"/{project_path[0].lower()}{project_path[2:]}"
    
    docker_cmd = [
        "docker", "run", "--rm",
        "-v", f"{RUST_PROJECT_DIR.resolve()}:/workspace",
        "rust:latest",
        "bash", "-c",
        f"cd /workspace && rustup target add x86_64-unknown-linux-gnu && cargo build {'--release' if release else ''} --target x86_64-unknown-linux-gnu"
    ]
    
    print_info("Pulling Rust Docker image (first time only, may take a few minutes)...")
    print_info(f"Command: {' '.join(docker_cmd[:6])}...")
    
    try:
        result = subprocess.run(
            docker_cmd,
            check=True,
            capture_output=False
        )
        
        output_file = RUST_PROJECT_DIR / "target" / "x86_64-unknown-linux-gnu" / "release" / "libcmi_core.so"
        
        if output_file.exists():
            print_success(f"Docker build successful!")
            print_info(f"Output: {output_file}")
            print_info(f"Size: {output_file.stat().st_size / 1024:.1f} KB")
            
            # Copy to standard location for consistency
            target_copy = OUTPUT_DIR / "libcmi_core_linux.so"
            target_copy.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(output_file, target_copy)
            print_info(f"Copied to: {target_copy}")
            
            return True, target_copy
        else:
            print_error(f"Build completed but output not found: {output_file}")
            return False, None
            
    except subprocess.CalledProcessError as e:
        print_error(f"Docker build failed with exit code {e.returncode}")
        return False, None
    except Exception as e:
        print_error(f"Unexpected error: {e}")
        return False, None

def run_tests() -> bool:
    """Run Rust unit tests"""
    print_header("Running Unit Tests")
    
    cmd = ["cargo", "test", "--release"]
    print_info(f"Running: {' '.join(cmd)}")
    
    try:
        subprocess.run(cmd, cwd=RUST_PROJECT_DIR, check=True)
        print_success("All tests passed!")
        return True
    except subprocess.CalledProcessError:
        print_error("Tests failed!")
        return False

# ============================================================================
# MAIN
# ============================================================================

def main():
    parser = argparse.ArgumentParser(
        description="Build Rust CMI Engine for Python FFI",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  # Build for Google Colab (Linux)
  python scripts/build_rust_engine.py --target linux
  
  # Build for local development (Windows/Linux/Mac)
  python scripts/build_rust_engine.py --target native
  
  # Build without optimizations (faster compilation, testing only)
  python scripts/build_rust_engine.py --target native --debug
        """
    )
    
    parser.add_argument(
        "--target",
        choices=["native", "linux"],
        default="native",
        help="Build target platform"
    )
    
    parser.add_argument(
        "--debug",
        action="store_true",
        help="Build in debug mode (faster compilation, slower runtime)"
    )
    
    parser.add_argument(
        "--test",
        action="store_true",
        help="Run unit tests after building"
    )
    
    parser.add_argument(
        "--skip-checks",
        action="store_true",
        help="Skip environment checks (for CI/CD)"
    )
    
    args = parser.parse_args()
    
    # Environment checks
    if not args.skip_checks:
        if not check_rust_installed() and args.target == "native":
            sys.exit(1)
    
    # Build
    release_mode = not args.debug
    success = False
    output_path = None
    
    if args.target == "native":
        success, output_path = build_native(release=release_mode)
    elif args.target == "linux":
        success, output_path = build_linux_docker(release=release_mode)
    
    if not success:
        print_error("Build failed!")
        sys.exit(1)
    
    # Run tests if requested
    if args.test:
        if not run_tests():
            sys.exit(1)
    
    # Final summary
    print_header("Build Summary")
    print_success(f"Target: {args.target}")
    print_success(f"Mode: {'Release' if release_mode else 'Debug'}")
    if output_path:
        print_success(f"Output: {output_path}")
    
    print("\n" + "="*60)
    print(f"{Colors.OKGREEN}{Colors.BOLD}🎉 BUILD COMPLETE!{Colors.ENDC}")
    print("="*60 + "\n")
    
    if args.target == "linux":
        print_info("Next step: Run 'python scripts/inject_rust_blob.ts' to embed binary")

if __name__ == "__main__":
    main()
