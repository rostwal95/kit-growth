# frozen_string_literal: true

class Workspace < ApplicationRecord
  has_many :workspace_memberships, dependent: :destroy
  has_many :users, through: :workspace_memberships
  
  has_many :broadcasts, dependent: :destroy
  has_many :subscribers, dependent: :destroy
  has_many :tags, dependent: :destroy
  has_many :segments, dependent: :destroy
  has_many :forms, dependent: :destroy
  has_many :landing_pages, dependent: :destroy
  has_many :sequences, dependent: :destroy
  has_many :automations, dependent: :destroy
  has_many :products, dependent: :destroy
  has_many :purchases, dependent: :destroy
  has_many :media_assets, dependent: :destroy
  has_many :recommendations, dependent: :destroy
  has_many :integrations, dependent: :destroy
  has_many :webhook_endpoints, dependent: :destroy
  has_many :notifications, dependent: :destroy
  has_many :daily_rollups, dependent: :destroy
  has_many :events, dependent: :destroy
  has_many :event_projections, dependent: :destroy
  has_many :templates, dependent: :destroy
  has_many :template_favorites, dependent: :destroy

  validates :name, presence: true
  validates :handle, uniqueness: true, allow_nil: true
  validates :plan, presence: true
end
