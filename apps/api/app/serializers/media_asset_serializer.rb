# frozen_string_literal: true

class MediaAssetSerializer
  class << self
    def call(asset)
      {
        id: asset.id,
        workspace_id: asset.workspace_id,
        kind: asset.kind,
        storage_key: asset.storage_key,
        url: asset.url,
        thumbnail_url: asset.thumbnail_url,
        meta: asset.meta || {},
        created_at: asset.created_at&.iso8601
      }
    end
  end
end
