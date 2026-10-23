package com.orvix.api.simulation.repository.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Column;
import java.util.UUID;

@Entity
@Table(name = "repositories")
public class Repository {
    @Id
    private UUID id;
    @Column(name = "product_id")
    private UUID productId;
    private String name;
    private String language;
    private String framework;

    public Repository() {}

    public UUID getId() { return id; }
    public UUID getProductId() { return productId; }
    public String getName() { return name; }
    public String getLanguage() { return language; }
    public String getFramework() { return framework; }

    public static Repository create(UUID productId) {
        Repository r = new Repository();
        r.id = UUID.randomUUID();
        r.productId = productId;
        return r;
    }

    public void edit(String name, String language, String framework) {
        this.name = name;
        this.language = language;
        this.framework = framework;
    }
}
