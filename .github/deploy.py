"""Actualizar la instalación existente de /repo/ sin sincronizar ni borrar directorios."""

import argparse
import ftplib
import io
import os
from pathlib import Path
import secrets
import ssl
import subprocess


PRIVATE = "includes/iah"
SITE = "https://repositorio.iespaltohuallaga.edu.pe/repo"
LOCAL = "http://localhost:8888/repositorio/public"


def destination(path):
    if any(part.startswith(".") for part in path.parts):
        return None
    if path == Path("public/index.php") or (
        path.parts[0] in {"app", "bootstrap", "config", "routes"} and path.suffix == ".php"
    ):
        return f"{PRIVATE}/{path}"
    if path.parts[:2] == ("public", "assets") and path.suffix in {
        ".js", ".css", ".png", ".jpg", ".jpeg", ".webp", ".svg", ".ico", ".woff2", ".xsl"
    } and "docs" not in path.parts:
        return path.relative_to("public").as_posix()
    return None


def production_content(path):
    """Reproducir los ajustes de cPanel sin modificar el entorno local."""
    if path.suffix not in {".php", ".js", ".xsl", ".css"}:
        return path.read_bytes()
    text = path.read_text(encoding="utf-8")
    text = text.replace("__DIR__ . '/../../public/assets/", "__DIR__ . '/../../../../assets/")
    text = text.replace(LOCAL, SITE).replace("/repositorio/public", "/repo")

    # Los datos históricos conservan las URL de desarrollo. No cambiar la BD.
    if path == Path("app/DTO/Response.php"):
        start = text.index("        echo json_encode($payload,")
        text = text[:start] + """        // Resolve only legacy URLs, leaving original database records intact.
        array_walk_recursive($payload, static function (&$value, $key) {
            if (!is_string($value)) return;
            if (str_starts_with($value, '/repositorio/public/assets/')) {
                $value = '/repo/assets/' . substr($value, strlen('/repositorio/public/assets/'));
            } elseif (str_starts_with($value, 'http://localhost:8888/repositorio/public/')) {
                $value = config('app.url') . substr($value, strlen('http://localhost:8888/repositorio/public'));
            } elseif ($value === '/assets/img/banner-ies-alto-huallaga.jpg') {
                $value = '/repo/assets/img/hero-bg-ies-alto-huallaga-1793306819.png';
            }
        });
""" + text[start:]
    elif path == Path("app/Repositories/ProjectRepository.php"):
        text = text.replace("pi.target_url as handle_url",
                            f"REPLACE(pi.target_url, '{LOCAL}/', '{SITE}/') as handle_url")
    elif path == Path("app/Services/CoverService.php"):
        start = text.index("        // 1. Try macOS")
        text = text[:start] + "        if (!function_exists('exec')) return null;\n" + text[start:]
    elif path == Path("config/database.php"):
        text = text.replace("PDO::MYSQL_ATTR_INIT_COMMAND",
                            r"(defined('Pdo\\Mysql::ATTR_INIT_COMMAND') ? \Pdo\Mysql::ATTR_INIT_COMMAND : PDO::MYSQL_ATTR_INIT_COMMAND)")
    elif path == Path("public/assets/js/views/LoginView.js"):
        # Las cuentas rápidas de la instalación de prueba no se publican.
        text = text[:text.index("        const loadQuickUser")] + text[text.index("        return {\n            username,"):]
        text = text.replace("            loadQuickUser,\n", "")
        text = text[:text.index("                    <!-- QUICK ROLES")] + text[text.rindex("                </div>\n            </div>\n        </div>"):]
        if "loadQuickUser" in text or "QUICK ROLES" in text:
            raise ValueError("Revisar los accesos de demostración antes de publicar")
    return text.encode("utf-8")


def package():
    files = {}
    tracked = subprocess.check_output(["git", "ls-files", "-z"]).decode().split("\0")
    for name in filter(None, tracked):
        path = Path(name)
        remote = destination(path)
        if not remote:
            continue
        if path.resolve() != Path.cwd() / path or not path.is_file():
            raise ValueError(f"Archivo no válido para publicación: {path}")
        files[remote] = production_content(path)
    return files


class Hosting(ftplib.FTP_TLS):
    def ntransfercmd(self, cmd, rest=None):
        # El servidor exige reutilizar la sesión TLS del canal de control.
        conn, size = ftplib.FTP.ntransfercmd(self, cmd, rest)
        return self.context.wrap_socket(conn, server_hostname=self.host, session=self.sock.session), size

    def read(self, name):
        data = io.BytesIO()
        self.retrbinary("RETR " + name, data.write)
        return data.getvalue()


def deploy(ftp, files, publish):
    if b"Require all denied" not in ftp.read(f"{PRIVATE}/.htaccess"):
        raise RuntimeError("No se confirmó la protección de la carpeta privada")
    if b"/includes/iah/public/index.php" not in ftp.read("index.php"):
        raise RuntimeError("La raíz FTPS no corresponde a la instalación de /repo/")

    staged = {}
    changes = 0
    try:
        for remote, data in files.items():
            try:
                if ftp.read(remote) == data:
                    continue
            except ftplib.error_perm as error:
                if not str(error).startswith("550"):
                    raise
            changes += 1
            print("Cambio:", remote, flush=True)
            if not publish:
                continue
            temp = f"{PRIVATE}/deploy-{secrets.token_hex(12)}.tmp"
            staged[remote] = temp
            ftp.storbinary("STOR " + temp, io.BytesIO(data))
            if ftp.read(temp) != data:
                raise RuntimeError(f"Transferencia incompleta: {remote}")

        # Activar solo tras verificar todos los archivos, con la portada al final.
        for remote in sorted(staged, key=lambda name: name == f"{PRIVATE}/public/index.php"):
            ftp.rename(staged[remote], remote)
            del staged[remote]
            if ftp.read(remote) != files[remote]:
                raise RuntimeError(f"No se pudo verificar {remote}")
    finally:
        for temp in staged.values():
            try:
                ftp.delete(temp)
            except ftplib.error_perm:
                pass
    print(f"{changes} cambios en {len(files)} archivos revisados.")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=["check", "compare", "publish"])
    args = parser.parse_args()
    files = package()
    if args.mode == "check":
        for name, data in files.items():
            if name.endswith((".php", ".js")):
                cmd = ["php", "-l"] if name.endswith(".php") else ["node", "--input-type=module", "--check"]
                if subprocess.run(cmd, input=data, stdout=subprocess.DEVNULL).returncode:
                    raise SystemExit(f"Sintaxis incorrecta: {name}")
        print(f"Paquete validado: {len(files)} archivos.")
        return

    for key in ("FTP_HOST", "FTP_USER", "FTP_PASS"):
        if not os.getenv(key):
            raise SystemExit(f"Falta el secreto {key}")
    context = ssl.create_default_context()
    context.minimum_version = context.maximum_version = ssl.TLSVersion.TLSv1_2
    with Hosting(context=context, timeout=30) as ftp:
        ftp.connect(os.environ["FTP_HOST"], 21)
        ftp.login(os.environ["FTP_USER"], os.environ["FTP_PASS"])
        ftp.prot_p()
        deploy(ftp, files, args.mode == "publish")


if __name__ == "__main__":
    main()
