#!/usr/bin/env bash
# ==============================================================================
# camelot-kvm-ssd.sh(8) — Fabrica KVM/QEMU en SSD para Camelot (CERO Docker)
#                         camelot.1wise.es · KS-1 Xeon-D 1520 · Fedora 45
#
# Crea y gestiona dos maquinas virtuales nativas KVM sobre el SSD de Camelot
# usando imagenes qcow2 con backing file + TRIM (discard=unmap) + snapshots:
#
#   1. camelot-fedora-gen   — VM Fedora general (laboratorio, pruebas, servicios)
#   2. camelot-psicodelica  — La Maquina Virtual Psicodelica (/subroot aislado
#                             con snapshot dorado 'clean-tea-zero' reversible en 1s)
#
# Reglas de oro:
#   - CERO Docker, CERO Podman innecesario: virtualizacion por hardware VT-x (/dev/kvm).
#   - Por defecto ejecuta en modo DRY-RUN; añade --apply para crear/modificar.
#   - Acceso por clave SSH (lee ~/.ssh/authorized_keys o --ssh-pubkey <fichero>),
#     nunca contrasenas fijas en Git.
#
# Uso:
#   sudo bash deploy/camelot/camelot-kvm-ssd.sh --check-vt
#   sudo bash deploy/camelot/camelot-kvm-ssd.sh --install-kvm [--apply]
#   sudo bash deploy/camelot/camelot-kvm-ssd.sh --create-fedora-general [--apply]
#   sudo bash deploy/camelot/camelot-kvm-ssd.sh --create-psicodelica [--apply]
#   sudo bash deploy/camelot/camelot-kvm-ssd.sh --reset-psicodelica [--apply]
# ==============================================================================
set -euo pipefail

ACTION=""
APPLY=0
IMG_ROOT="/var/lib/libvirt/images"
BASE_DIR="${IMG_ROOT}/base"
FEDORA_BASE_IMG="${BASE_DIR}/fedora-cloud-base.qcow2"
SSH_PUBKEY_FILE=""

for ((i=1; i<=$#; i++)); do
  arg="${!i}"
  case "$arg" in
    --check-vt) ACTION="check-vt" ;;
    --install-kvm) ACTION="install-kvm" ;;
    --create-fedora-general) ACTION="create-fedora-general" ;;
    --create-psicodelica) ACTION="create-psicodelica" ;;
    --reset-psicodelica) ACTION="reset-psicodelica" ;;
    --apply) APPLY=1 ;;
    --img-root)
      i=$((i+1))
      IMG_ROOT="${!i:-/var/lib/libvirt/images}"
      BASE_DIR="${IMG_ROOT}/base"
      FEDORA_BASE_IMG="${BASE_DIR}/fedora-cloud-base.qcow2"
      ;;
    --base-img)
      i=$((i+1))
      FEDORA_BASE_IMG="${!i:-${BASE_DIR}/fedora-cloud-base.qcow2}"
      ;;
    --ssh-pubkey)
      i=$((i+1))
      SSH_PUBKEY_FILE="${!i:-}"
      ;;
    -h|--help)
      sed -n '2,27p' "$0"
      exit 0
      ;;
    *)
      echo "[ERROR] Flag desconocido: $arg" >&2
      exit 1
      ;;
  esac
done

if [[ -z "${ACTION}" ]]; then
  sed -n '2,27p' "$0"
  exit 0
fi

run_cmd() {
  if [[ "${APPLY}" -eq 1 ]]; then
    "$@"
  else
    echo "[DRY-RUN] $*"
  fi
}

require_root_if_apply() {
  if [[ "${APPLY}" -eq 1 && "${EUID:-$(id -u)}" -ne 0 ]]; then
    echo "[ERROR] Usa sudo junto con --apply." >&2
    exit 1
  fi
}

detect_ssh_pubkey() {
  if [[ -n "${SSH_PUBKEY_FILE}" && -f "${SSH_PUBKEY_FILE}" ]]; then
    head -n 1 "${SSH_PUBKEY_FILE}"
    return 0
  fi
  for candidate in /root/.ssh/authorized_keys /home/*/.ssh/authorized_keys /root/.ssh/id_ed25519.pub; do
    if [[ -f "${candidate}" ]]; then
      grep -m1 -E '^ssh-(ed25519|rsa|ecdsa)' "${candidate}" && return 0
    fi
  done
  echo "ssh-ed25519 AAAA_REEMPLAZA_CON_TU_CLAVE_PUBLICA_SSH camelot-admin"
}

check_vt() {
  echo "=============================================================================="
  echo "  CAMELOT(8) · Diagnostico KVM / VT-x / SSD (CERO Docker)"
  echo "=============================================================================="
  local vmx_count
  vmx_count="$(grep -Ec '(vmx|svm)' /proc/cpuinfo || true)"
  echo "[INFO] Hilos con VT-x/AMD-V : ${vmx_count} (Intel Xeon-D 1520 debe ser > 0)"
  if [[ -e /dev/kvm ]]; then
    echo "[OK]   /dev/kvm disponible"
  else
    echo "[AVISO] /dev/kvm no visible aun (carga 'modprobe kvm_intel' o instala KVM)."
  fi
  echo "[INFO] Espacio libre en ${IMG_ROOT} (o /var/lib):"
  df -h "${IMG_ROOT}" 2>/dev/null || df -h /var/lib
  echo "[INFO] Temporizador TRIM del SSD (fstrim.timer):"
  systemctl is-enabled fstrim.timer 2>/dev/null || echo "  (desactivado — se activara con --install-kvm)"
}

install_kvm() {
  require_root_if_apply
  echo "=============================================================================="
  echo "  CAMELOT(8) · Instalando stack KVM/QEMU/libvirt en Fedora 45 (APPLY=${APPLY})"
  echo "=============================================================================="
  run_cmd dnf install -y \
    qemu-kvm libvirt virt-install virt-viewer \
    libguestfs-tools cloud-utils genisoimage edk2-ovmf
  run_cmd systemctl enable --now libvirtd
  run_cmd systemctl enable --now fstrim.timer
  run_cmd install -d -m 0755 "${BASE_DIR}" "${IMG_ROOT}/fedora-general" "${IMG_ROOT}/psicodelica"

  if [[ "${APPLY}" -eq 1 ]]; then
    virsh net-autostart default 2>/dev/null || true
    virsh net-start default 2>/dev/null || true
    restorecon -Rv "${IMG_ROOT}" 2>/dev/null || true
    echo ""
    echo "[OK] KVM/libvirt listo en SSD. Descarga una imagen Fedora Cloud Base en:"
    echo "     ${FEDORA_BASE_IMG}"
    echo "     Ejemplo (verifica la URL oficial en fedoraproject.org/cloud/download):"
    echo "     curl -fL -o ${FEDORA_BASE_IMG} <URL_FEDORA_CLOUD_BASE_X86_64_QCOW2>"
  else
    echo "[INFO] Simulacion terminada. Ejecuta con --apply para instalar KVM y activar TRIM SSD."
  fi
}

create_vm_from_base() {
  local vm_name="$1"
  local vm_dir="$2"
  local disk_size="$3"
  local ram_mb="$4"
  local vcpus="$5"
  local hostname_vm="$6"
  local mode="$7"

  require_root_if_apply
  echo "=============================================================================="
  echo "  CAMELOT(8) · Creando VM KVM '${vm_name}' en SSD (APPLY=${APPLY})"
  echo "=============================================================================="

  local overlay_img="${vm_dir}/${vm_name}.qcow2"
  local seed_iso="${vm_dir}/${vm_name}-seed.iso"
  local pubkey
  pubkey="$(detect_ssh_pubkey)"

  if [[ "${APPLY}" -eq 1 && ! -f "${FEDORA_BASE_IMG}" ]]; then
    echo "[ERROR] No existe la imagen base SSD: ${FEDORA_BASE_IMG}" >&2
    echo "        Descargala primero desde https://fedoraproject.org/cloud/download/" >&2
    echo "        o indica otra ruta con --base-img /ruta/a/imagen.qcow2" >&2
    exit 1
  fi

  run_cmd install -d -m 0755 "${vm_dir}"
  run_cmd qemu-img create -f qcow2 -F qcow2 -b "${FEDORA_BASE_IMG}" "${overlay_img}" "${disk_size}"

  if [[ "${APPLY}" -eq 1 ]]; then
    local tmp_seed
    tmp_seed="$(mktemp -d)"
    trap 'rm -rf "${tmp_seed}"' RETURN

    cat > "${tmp_seed}/meta-data" <<EOF
instance-id: ${vm_name}-$(date -u +%Y%m%d)
local-hostname: ${hostname_vm}
EOF

    if [[ "${mode}" == "psicodelica" ]]; then
      cat > "${tmp_seed}/user-data" <<EOF
#cloud-config
hostname: ${hostname_vm}
users:
  - name: angelito
    groups: wheel
    shell: /bin/bash
    sudo: ['ALL=(ALL) NOPASSWD:ALL']
    ssh_authorized_keys:
      - ${pubkey}
ssh_pwauth: false
package_update: false
write_files:
  - path: /etc/motd
    permissions: '0644'
    content: |
      ========================================================================
        CAMELOT · MAQUINA VIRTUAL PSICODELICA (/subroot · KVM sobre SSD)
        "No hay Docker aqui: solo silicio VT-x, espejos de Miniyo y una taza
         de te. Si rompes el laberinto, Camelot te devuelve a clean-tea-zero."
      ========================================================================
  - path: /subroot/README.txt
    permissions: '0444'
    content: |
      BIENVENIDO A LA MAQUINA VIRTUAL PSICODELICA DE CAMELOT (KVM SSD)
      Recorrido: Gentoo -> Alpine -> AlaWise
      Este entorno es una VM KVM real aislada en Camelot (192.99.35.15).
      Restauracion instantanea desde el host:
        sudo bash deploy/camelot/camelot-kvm-ssd.sh --reset-psicodelica --apply
runcmd:
  - mkdir -p /subroot/gentoo /subroot/alpine /subroot/alawise
  - chmod -R a+rX /subroot
EOF
    else
      cat > "${tmp_seed}/user-data" <<EOF
#cloud-config
hostname: ${hostname_vm}
users:
  - name: t42admin
    groups: wheel
    shell: /bin/bash
    sudo: ['ALL=(ALL) NOPASSWD:ALL']
    ssh_authorized_keys:
      - ${pubkey}
ssh_pwauth: false
package_update: false
write_files:
  - path: /etc/motd
    permissions: '0644'
    content: |
      ========================================================================
        CAMELOT · VM FEDORA GENERAL (KVM sobre SSD · CERO Docker)
      ========================================================================
EOF
    fi

    cloud-localds "${seed_iso}" "${tmp_seed}/user-data" "${tmp_seed}/meta-data"
    restorecon -Rv "${vm_dir}" 2>/dev/null || true
  else
    echo "[DRY-RUN] cloud-localds ${seed_iso} <user-data-${mode}> <meta-data>"
  fi

  run_cmd virt-install \
    --name "${vm_name}" \
    --memory "${ram_mb}" \
    --vcpus "${vcpus}" \
    --cpu host-passthrough \
    --disk "path=${overlay_img},format=qcow2,bus=virtio,discard=unmap" \
    --disk "path=${seed_iso},device=cdrom" \
    --os-variant fedora-unknown \
    --network network=default,model=virtio \
    --graphics none \
    --console pty,target_type=serial \
    --import \
    --noautoconsole

  if [[ "${APPLY}" -eq 1 ]]; then
    echo "[OK] VM '${vm_name}' lanzada en KVM."
    echo "     Ver IP local NAT : sudo virsh domifaddr ${vm_name}"
    echo "     Consola serie    : sudo virsh console ${vm_name}  (salir con Ctrl+])"
    if [[ "${mode}" == "psicodelica" ]]; then
      echo "     Cuando acabe cloud-init (~30s), crea tu snapshot dorado limpio:"
      echo "       sudo virsh snapshot-create-as ${vm_name} clean-tea-zero 'Estado virgen de la VM psicodelica'"
    fi
  else
    echo "[INFO] Simulacion terminada. Ejecuta con --apply para crear '${vm_name}' en el SSD."
  fi
}

reset_psicodelica() {
  require_root_if_apply
  echo "=============================================================================="
  echo "  CAMELOT(8) · Restaurando 'camelot-psicodelica' -> clean-tea-zero (APPLY=${APPLY})"
  echo "=============================================================================="
  run_cmd virsh snapshot-revert camelot-psicodelica clean-tea-zero
  if [[ "${APPLY}" -eq 1 ]]; then
    echo "[OK] La Maquina Virtual Psicodelica ha vuelto intacta al punto 'clean-tea-zero'."
  fi
}

case "${ACTION}" in
  check-vt) check_vt ;;
  install-kvm) install_kvm ;;
  create-fedora-general)
    create_vm_from_base \
      "camelot-fedora-gen" \
      "${IMG_ROOT}/fedora-general" \
      "30G" "4096" "2" \
      "fedora-general" \
      "general"
    ;;
  create-psicodelica)
    create_vm_from_base \
      "camelot-psicodelica" \
      "${IMG_ROOT}/psicodelica" \
      "20G" "2048" "2" \
      "psicodelica" \
      "psicodelica"
    ;;
  reset-psicodelica) reset_psicodelica ;;
esac
