#!/usr/bin/env bash
# OpenSTEM Initiative: read-only summary of a Linux computer.
# Usage: chmod u+x system-report.sh && ./system-report.sh
# It changes nothing and sends nothing. Review the output before sharing it,
# because it includes the computer's name and network addresses.
set -euo pipefail

section() { printf '\n== %s ==\n' "$1"; }
have() { command -v "$1" >/dev/null 2>&1; }

section "System"
echo "Computer: $(hostname)"
echo "Date:     $(date)"
echo "Kernel:   $(uname -sr)"
if [ -r /etc/os-release ]; then
  . /etc/os-release
  echo "OS:       ${PRETTY_NAME:-unknown}"
fi

section "Processor"
if have lscpu; then lscpu | grep -E 'Model name|Architecture|^CPU\(s\)' || true; else echo "lscpu not available"; fi

section "Memory"
if have free; then free -h; else echo "free not available"; fi

section "Storage"
df -h /
if have lsblk; then lsblk -d -o NAME,SIZE,MODEL; fi

section "Network addresses"
if have ip; then ip -brief address; else echo "ip not available"; fi
