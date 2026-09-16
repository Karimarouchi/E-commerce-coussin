package com.ecommerce.service;

import com.ecommerce.dto.request.CategoryRequest;
import com.ecommerce.dto.response.CategoryResponse;
import com.ecommerce.entity.Category;
import com.ecommerce.repository.CategoryRepository;
import com.ecommerce.repository.ProductRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.text.Normalizer;
import java.util.List;

@Service
@RequiredArgsConstructor
public class CategoryService {

    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;

    // ── Admin: Get all categories (flat, ordered) ──────────────────────
    @Transactional(readOnly = true)
    public List<CategoryResponse> getAllCategories() {
        return categoryRepository.findAllOrdered().stream()
                .map(this::mapToResponse)
                .toList();
    }

    // ── Admin: Get category by ID ──────────────────────────────────────
    @Transactional(readOnly = true)
    public CategoryResponse getCategoryById(Long id) {
        Category category = findOrThrow(id);
        return mapToResponse(category);
    }

    // ── Admin: Create category ─────────────────────────────────────────
    @Transactional
    public CategoryResponse createCategory(CategoryRequest request) {
        String slug = generateSlug(request.getSlug(), request.getNom());

        if (categoryRepository.existsBySlug(slug)) {
            throw new IllegalArgumentException("Une catégorie avec ce slug existe déjà: " + slug);
        }

        Category category = Category.builder()
                .nom(request.getNom().trim())
                .slug(slug)
                .description(request.getDescription())
                .imageUrl(request.getImageUrl())
                .type(request.getType())
                .visMenu(request.isVisMenu())
                .visHomepage(request.isVisHomepage())
                .visMobile(request.isVisMobile())
                .visFooter(request.isVisFooter())
                .menuPosition(request.getMenuPosition())
                .displayOrder(request.getDisplayOrder())
                .statut(request.getStatut())
                .vedette(request.isVedette())
                .badgeBestseller(request.isBadgeBestseller())
                .badgeNouveau(request.isBadgeNouveau())
                .badgePromo(request.isBadgePromo())
                .metaTitle(request.getMetaTitle())
                .metaDescription(request.getMetaDescription())
                .build();

        if (request.getParentId() != null) {
            Category parent = findOrThrow(request.getParentId());
            category.setParent(parent);
        }

        // Shift siblings at or after the new position
        int newPos = request.getMenuPosition();
        List<Category> siblings = getSiblings(request.getParentId());
        for (Category s : siblings) {
            if (s.getMenuPosition() >= newPos) {
                s.setMenuPosition(s.getMenuPosition() + 1);
                categoryRepository.save(s);
            }
        }

        category = categoryRepository.save(category);
        return mapToResponse(category);
    }

    // ── Admin: Update category ─────────────────────────────────────────
    @Transactional
    public CategoryResponse updateCategory(Long id, CategoryRequest request) {
        Category category = findOrThrow(id);

        String slug = generateSlug(request.getSlug(), request.getNom());
        if (!category.getSlug().equals(slug) && categoryRepository.existsBySlug(slug)) {
            throw new IllegalArgumentException("Une catégorie avec ce slug existe déjà: " + slug);
        }

        int oldPos = category.getMenuPosition();
        int newPos = request.getMenuPosition();
        Long oldParentId = category.getParent() != null ? category.getParent().getId() : null;
        Long newParentId = request.getParentId();
        boolean parentChanged = (oldParentId == null && newParentId != null)
                || (oldParentId != null && !oldParentId.equals(newParentId));

        // Shift sibling positions when position or parent changes
        if (parentChanged) {
            // Remove from old group: shift old siblings down
            List<Category> oldSiblings = getSiblings(oldParentId);
            for (Category s : oldSiblings) {
                if (!s.getId().equals(id) && s.getMenuPosition() > oldPos) {
                    s.setMenuPosition(s.getMenuPosition() - 1);
                    categoryRepository.save(s);
                }
            }
            // Insert into new group: shift new siblings up
            List<Category> newSiblings = getSiblings(newParentId);
            for (Category s : newSiblings) {
                if (s.getMenuPosition() >= newPos) {
                    s.setMenuPosition(s.getMenuPosition() + 1);
                    categoryRepository.save(s);
                }
            }
        } else if (oldPos != newPos) {
            // Same group, position changed: shift siblings between old and new
            List<Category> siblings = getSiblings(oldParentId);
            if (newPos < oldPos) {
                // Moving up: shift those in [newPos, oldPos-1] down by 1
                for (Category s : siblings) {
                    if (!s.getId().equals(id) && s.getMenuPosition() >= newPos && s.getMenuPosition() < oldPos) {
                        s.setMenuPosition(s.getMenuPosition() + 1);
                        categoryRepository.save(s);
                    }
                }
            } else {
                // Moving down: shift those in [oldPos+1, newPos] up by 1
                for (Category s : siblings) {
                    if (!s.getId().equals(id) && s.getMenuPosition() > oldPos && s.getMenuPosition() <= newPos) {
                        s.setMenuPosition(s.getMenuPosition() - 1);
                        categoryRepository.save(s);
                    }
                }
            }
        }

        category.setNom(request.getNom().trim());
        category.setSlug(slug);
        category.setDescription(request.getDescription());
        category.setImageUrl(request.getImageUrl());
        category.setType(request.getType());
        category.setVisMenu(request.isVisMenu());
        category.setVisHomepage(request.isVisHomepage());
        category.setVisMobile(request.isVisMobile());
        category.setVisFooter(request.isVisFooter());
        category.setMenuPosition(newPos);
        category.setDisplayOrder(request.getDisplayOrder());
        category.setStatut(request.getStatut());
        category.setVedette(request.isVedette());
        category.setBadgeBestseller(request.isBadgeBestseller());
        category.setBadgeNouveau(request.isBadgeNouveau());
        category.setBadgePromo(request.isBadgePromo());
        category.setMetaTitle(request.getMetaTitle());
        category.setMetaDescription(request.getMetaDescription());

        if (request.getParentId() != null) {
            if (request.getParentId().equals(id)) {
                throw new IllegalArgumentException("Une catégorie ne peut pas être son propre parent");
            }
            Category parent = findOrThrow(request.getParentId());
            category.setParent(parent);
        } else {
            category.setParent(null);
        }

        category = categoryRepository.save(category);
        return mapToResponse(category);
    }

    // ── Admin: Toggle statut only (ne touche pas à l'image ni aux autres champs) ──
    @Transactional
    public CategoryResponse toggleStatut(Long id) {
        Category category = findOrThrow(id);
        String current = category.getStatut() == null ? "actif" : category.getStatut();
        category.setStatut("actif".equalsIgnoreCase(current) ? "désactivé" : "actif");
        return mapToResponse(categoryRepository.save(category));
    }

    // ── Admin: Toggle vedette only ─────────────────────────────────────
    @Transactional
    public CategoryResponse toggleVedette(Long id) {
        Category category = findOrThrow(id);
        category.setVedette(!category.isVedette());
        return mapToResponse(categoryRepository.save(category));
    }

    // ── Admin: Delete category ─────────────────────────────────────────
    @Transactional
    public void deleteCategory(Long id) {
        Category category = findOrThrow(id);
        long childCount = categoryRepository.countByParentId(id);
        if (childCount > 0) {
            throw new IllegalArgumentException(
                    "Impossible de supprimer : " + childCount
                            + " sous-catégorie(s) y sont rattachées. Supprimez-les d'abord.");
        }
        categoryRepository.delete(category);
    }

    // ── Public: Get menu categories (tree) ─────────────────────────────
    @Transactional(readOnly = true)
    public List<CategoryResponse> getMenuCategories() {
        List<Category> menuCats = categoryRepository.findMenuCategories();

        // Build tree: only root categories, attach children
        List<Category> roots = menuCats.stream()
                .filter(c -> c.getParent() == null)
                .toList();

        return roots.stream()
                .map(root -> {
                    CategoryResponse resp = mapToResponse(root);
                    List<CategoryResponse> childrenResp = menuCats.stream()
                            .filter(c -> c.getParent() != null && c.getParent().getId().equals(root.getId()))
                            .sorted((a, b) -> Integer.compare(a.getMenuPosition(), b.getMenuPosition()))
                            .map(this::mapToResponse)
                            .toList();
                    resp.setChildren(childrenResp);
                    return resp;
                })
                .toList();
    }

    // ── Public: Get homepage categories ─────────────────────────────────
    @Transactional(readOnly = true)
    public List<CategoryResponse> getHomepageCategories() {
        return categoryRepository.findHomepageCategories().stream()
                .map(this::mapToResponse)
                .toList();
    }

    // ── Admin: Reorder categories by drag & drop ───────────────────────
    @Transactional
    public void reorderCategories(List<Long> orderedIds) {
        for (int i = 0; i < orderedIds.size(); i++) {
            Category cat = findOrThrow(orderedIds.get(i));
            cat.setMenuPosition(i + 1);
            cat.setDisplayOrder(i + 1);
            categoryRepository.save(cat);
        }
    }

    // ── Helpers ────────────────────────────────────────────────────────
    private List<Category> getSiblings(Long parentId) {
        if (parentId == null) {
            return categoryRepository.findByParentIsNullOrderByMenuPositionAsc();
        }
        return categoryRepository.findByParentIdOrderByMenuPositionAsc(parentId);
    }

    private Category findOrThrow(Long id) {
        return categoryRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Catégorie non trouvée avec l'id: " + id));
    }

    private String generateSlug(String requestSlug, String nom) {
        String base = (requestSlug != null && !requestSlug.isBlank()) ? requestSlug : nom;
        String normalized = Normalizer.normalize(base, Normalizer.Form.NFD)
                .replaceAll("[\\p{InCombiningDiacriticalMarks}]", "");
        String slug = normalized.toLowerCase()
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-|-$)", "");
        return "/" + slug;
    }

    private CategoryResponse mapToResponse(Category category) {
        return CategoryResponse.builder()
                .id(category.getId())
                .nom(category.getNom())
                .slug(category.getSlug())
                .description(category.getDescription())
                .imageUrl(category.getImageUrl())
                .parentId(category.getParent() != null ? category.getParent().getId() : null)
                .parentNom(category.getParent() != null ? category.getParent().getNom() : null)
                .type(category.getType())
                .niveau(category.getParent() == null ? 0 : 1)
                .childrenCount(categoryRepository.countByParentId(category.getId()))
                .productCount(productRepository.countByCategoryIdOrParentId(category.getId()))
                .visMenu(category.isVisMenu())
                .visHomepage(category.isVisHomepage())
                .visMobile(category.isVisMobile())
                .visFooter(category.isVisFooter())
                .menuPosition(category.getMenuPosition())
                .displayOrder(category.getDisplayOrder())
                .statut(category.getStatut())
                .vedette(category.isVedette())
                .badgeBestseller(category.isBadgeBestseller())
                .badgeNouveau(category.isBadgeNouveau())
                .badgePromo(category.isBadgePromo())
                .metaTitle(category.getMetaTitle())
                .metaDescription(category.getMetaDescription())
                .createdAt(category.getCreatedAt())
                .updatedAt(category.getUpdatedAt())
                .build();
    }
}
