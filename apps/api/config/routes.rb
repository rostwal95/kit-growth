# frozen_string_literal: true

Rails.application.routes.draw do
  get "/health", to: "health#show"

  namespace :v1 do
    post "sessions", to: "sessions#create"
    get "current_user", to: "auth#current"
    get "dashboard", to: "dashboard#show"
    get "growth/command-center", to: "growth_command_center#show"
    get "growth/funnel", to: "growth_funnel#index"
    get "growth/cohorts", to: "growth_cohorts#index"
    get "growth/opportunities", to: "growth_opportunities#index"
    get "growth/readouts", to: "growth_readouts#index"
    get "growth/data-quality", to: "growth_data_quality#show"
    post "growth/retention/reactivate", to: "retention_simulations#create"
    post "growth/monetization/preview", to: "billing_simulations#preview"
    post "growth/monetization/upgrade", to: "billing_simulations#upgrade"
    get "kit/account", to: "kit#account"
    get "kit/forms", to: "kit#forms"
    get "kit/subscribers", to: "kit#subscribers"
    get "kit/broadcasts", to: "kit#broadcasts"
    get "kit/endpoints", to: "kit#endpoints"
    get "welcome_sequence_health", to: "welcome_sequence_health#show"
    post "welcome_sequence_health", to: "welcome_sequence_health#create"
    get "purchase_to_tag_health", to: "welcome_sequence_health#show", defaults: { workflow_key: "purchase-to-tag-health" }
    post "purchase_to_tag_health", to: "welcome_sequence_health#create", defaults: { workflow_key: "purchase-to-tag-health" }
    resources :metric_contracts, only: :index
    resources :experiments, param: :key, only: %i[index show update] do
      member do
        post :assignment
        post :exposure
        post :lifecycle
        get :readout
      end
    end
    resources :feature_flags, param: :key, only: %i[show update]
    get "analytics/broadcasts", to: "broadcast_analytics#index"
    get "analytics/broadcasts/latest", to: "broadcast_analytics#latest"
    get "analytics/recommendations", to: "recommendation_analytics#index"
    post "auth/magic_link", to: "auth#magic_link"
    post "auth/magic_link/verify", to: "auth#verify_magic_link"
    post "auth/logout", to: "auth#logout"
    get "auth/current", to: "auth#current"
    resources :users, only: %i[index create show]
    resources :workspaces, only: %i[index create show] do
      resources :memberships, only: %i[index create update destroy], controller: "workspace_memberships"
    end
    resources :events, only: %i[index create]
    get "pixel.gif", to: "events#pixel"
    get "broadcast_click", to: "broadcast_clicks#show"
    get "unsubscribe", to: "broadcast_unsubscribes#show"
    post "unsubscribe", to: "broadcast_unsubscribes#create"
    post "webhooks/mailpit", to: "mail_webhooks#mailpit"
    post "webhooks/mailhog", to: "mail_webhooks#mailhog"
    post "webhooks/sendgrid", to: "sendgrid_events#create"
    resources :broadcasts do
      post :review, on: :member
      post :send, on: :member, action: :send_broadcast
    end
    resources :subscribers do
      collection do
        get :analytics
        get :export
        post :import
        post :bulk
      end
      resources :tags, only: %i[index create destroy], controller: "subscriber_tags"
      resources :purchases, only: :index, controller: "subscriber_purchases"
      resources :email_history, only: :index, controller: "subscriber_email_history"
      resources :segments, only: :index, controller: "subscriber_segments"
    end
    resources :tags, only: %i[index create update destroy]
    resources :segments do
      post :preview, on: :member
      post :preview, on: :collection
    end
    resources :recommendations, only: %i[index create update destroy]
    resources :sequences
    get "creator_profile", to: "creator_profiles#show"
    patch "creator_profile", to: "creator_profiles#update"
    get "creator_profile/reports", to: "creator_profiles#reports"
    get "public/creator_profiles/:handle", to: "creator_profiles#public_show"
    get "public/subscribers/confirm", to: "capture_confirmations#show"
    post "public/subscribers/confirm", to: "capture_confirmations#create"
    get "public/landing_pages/:slug", to: "landing_pages#public_show"
    get "public/forms/:id", to: "forms#public_show"
    get "grow/content", to: "grow_content#index"
    resources :forms do
      member do
        post :publish
        post :unpublish
        get :reports
      end
      resources :submissions, only: :create, controller: "form_submissions"
    end
    resources :landing_pages do
      member do
        post :publish
        post :unpublish
        get :reports
      end
      resources :submissions, only: :create, controller: "landing_page_submissions"
    end
    resources :templates
    get "unsplash/search", to: "unsplash#search"
    resources :media_assets, only: %i[index show create destroy] do
      member do
        get :file
      end
    end
    resources :integrations, only: %i[index destroy] do
      post :connect, on: :member
    end
    resources :webhook_endpoints, only: %i[index create update destroy]
    resources :notifications, only: %i[index update] do
      post :clear, on: :collection
    end
    get "settings", to: "settings#show"
    patch "settings", to: "settings#update"
  end
end
