package com.ecommerce.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
public class FileStorageService {

    private static final Set<String> ALLOWED_FOLDERS = Set.of(
            "products", "categories", "banners", "collections", "appearance"
    );

    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "image/jpeg", "image/jpg", "image/png", "image/webp",
            "image/gif", "image/x-icon", "image/vnd.microsoft.icon", "image/svg+xml"
    );

    @Value("${app.upload.dir:uploads}")
    private String uploadDir;

    @Value("${app.public-base-url:http://localhost:8080}")
    private String publicBaseUrl;

    public String store(MultipartFile file, String folder) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Fichier vide");
        }

        String safeFolder = (folder == null || folder.isBlank()) ? "products" : folder.trim().toLowerCase(Locale.ROOT);
        if (!ALLOWED_FOLDERS.contains(safeFolder)) {
            throw new IllegalArgumentException("Dossier non autorisé: " + safeFolder);
        }

        if (file.getSize() > MAX_BYTES) {
            throw new IllegalArgumentException("Fichier trop lourd (10 Mo maximum).");
        }
        String contentType = file.getContentType() != null ? file.getContentType().toLowerCase(Locale.ROOT) : "";
        if (!ALLOWED_CONTENT_TYPES.contains(contentType)) {
            throw new IllegalArgumentException("Type de fichier non autorisé: " + contentType);
        }

        String ext = extensionFor(file.getOriginalFilename(), contentType);
        String filename = UUID.randomUUID().toString().replace("-", "") + ext;

        Path root = Paths.get(uploadDir).toAbsolutePath().normalize();
        Path dir = root.resolve(safeFolder);
        Files.createDirectories(dir);

        // Le contenu doit correspondre à l'extension : pas de HTML / script déguisé en image
        byte[] bytes = file.getBytes();
        verifyContent(bytes, ext);

        Path target = dir.resolve(filename);
        Files.write(target, bytes);

        String base = publicBaseUrl.endsWith("/") ? publicBaseUrl.substring(0, publicBaseUrl.length() - 1) : publicBaseUrl;
        return base + "/uploads/" + safeFolder + "/" + filename;
    }

    private static final long MAX_BYTES = 10L * 1024 * 1024;

    /** Balises / attributs SVG capables d'exécuter du code ou de charger une ressource externe. */
    private static final Pattern SVG_DANGER = Pattern.compile(
            "<\\s*(script|foreignobject|iframe|embed|object|animate|set|handler|listener)\\b"
                    + "|\\bon[a-z]+\\s*="
                    + "|javascript\\s*:|vbscript\\s*:|data\\s*:\\s*text/html"
                    + "|<!\\s*(doctype|entity)|<\\?xml-stylesheet"
                    + "|(xlink:)?href\\s*=\\s*[\"'](?!#)"
                    + "|@import|url\\s*\\(\\s*[\"']?\\s*(?!#)",
            Pattern.CASE_INSENSITIVE);

    static void verifyContent(byte[] b, String ext) {
        boolean ok = switch (ext) {
            case ".png" -> startsWith(b, 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A);
            case ".jpg" -> startsWith(b, 0xFF, 0xD8, 0xFF);
            case ".gif" -> startsWith(b, 'G', 'I', 'F', '8');
            case ".webp" -> startsWith(b, 'R', 'I', 'F', 'F') && b.length > 12
                    && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P';
            case ".ico" -> startsWith(b, 0x00, 0x00, 0x01, 0x00);
            case ".svg" -> isSafeSvg(b);
            default -> false;
        };
        if (!ok) {
            throw new IllegalArgumentException(".svg".equals(ext)
                    ? "Ce SVG contient du code ou des liens externes : exportez-le sans script ni ressource liée."
                    : "Le contenu du fichier ne correspond pas à une image " + ext.substring(1).toUpperCase(Locale.ROOT) + ".");
        }
    }

    private static boolean isSafeSvg(byte[] b) {
        String text = new String(b, StandardCharsets.UTF_8);
        String head = text.stripLeading().toLowerCase(Locale.ROOT);
        if (!(head.startsWith("<svg") || head.startsWith("<?xml") || head.startsWith("<!--"))) return false;
        if (!head.contains("<svg")) return false;
        return !SVG_DANGER.matcher(text).find();
    }

    private static boolean startsWith(byte[] b, int... sig) {
        if (b.length < sig.length) return false;
        for (int i = 0; i < sig.length; i++) if ((b[i] & 0xFF) != sig[i]) return false;
        return true;
    }

    private String extensionFor(String originalName, String contentType) {
        if (originalName != null && originalName.contains(".")) {
            String ext = originalName.substring(originalName.lastIndexOf('.')).toLowerCase(Locale.ROOT);
            if (ext.matches("\\.(jpe?g|png|webp|gif|ico|svg)")) {
                return ext.equals(".jpeg") ? ".jpg" : ext;
            }
        }
        return switch (contentType) {
            case "image/png" -> ".png";
            case "image/webp" -> ".webp";
            case "image/gif" -> ".gif";
            case "image/svg+xml" -> ".svg";
            case "image/x-icon", "image/vnd.microsoft.icon" -> ".ico";
            default -> ".jpg";
        };
    }
}
