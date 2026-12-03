# frozen_string_literal: true

require "rails_helper"

RSpec.describe "Private controller contract" do
  private_controllers = %w[
    BroadcastAnalyticsController BroadcastsController CreatorProfilesController DashboardController EventsController
    BillingSimulationsController ExperimentsController FeatureFlagsController FormsController GrowContentController GrowthCohortsController
    GrowthCommandCenterController GrowthDataQualityController GrowthFunnelController GrowthOpportunitiesController
    GrowthReadoutsController IntegrationsController KitController LandingPagesController MediaAssetsController MetricContractsController NotificationsController
    RecommendationAnalyticsController RetentionSimulationsController
    RecommendationsController SegmentsController SequencesController SettingsController SubscriberEmailHistoryController
    SubscriberPurchasesController SubscriberSegmentsController SubscriberTagsController SubscribersController
    TagsController TemplatesController UnsplashController WebhookEndpointsController WelcomeSequenceHealthController
    WorkspaceMembershipsController
  ]

  private_controllers.each do |controller_name|
    it "keeps V1::#{controller_name} behind the workspace authorization base" do
      expect("V1::#{controller_name}".constantize).to be < V1::BaseController
    end
  end
end
