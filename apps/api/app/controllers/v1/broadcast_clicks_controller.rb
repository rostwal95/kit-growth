# frozen_string_literal: true

module V1
  class BroadcastClicksController < ApplicationController
    def show
      response.headers["Cache-Control"] = "private, no-store"
      response.headers["Referrer-Policy"] = "no-referrer"
      click = Tracking::BroadcastClick.resolve(request.query_parameters["token"])
      return head :not_found unless click

      target, recipient = click
      Tracking::BroadcastClick.enqueue(recipient)
      redirect_to target, allow_other_host: true
    end
  end
end
