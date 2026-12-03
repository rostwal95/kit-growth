# frozen_string_literal: true

class BindLegacyLandingPageUrls < ActiveRecord::Migration[8.1]
  def up
    add_column :landing_pages, :legacy_public_slug, :text
    add_index :landing_pages, :legacy_public_slug, unique: true

    execute <<~SQL
      UPDATE landing_pages
      SET legacy_public_slug = legacy.slug
      FROM (
        SELECT slug
        FROM landing_pages
        WHERE slug IS NOT NULL
        GROUP BY slug
        HAVING COUNT(*) = 1
      ) AS legacy
      WHERE landing_pages.slug = legacy.slug AND landing_pages.status = 'published'
    SQL
  end

  def down
    remove_column :landing_pages, :legacy_public_slug
  end
end
