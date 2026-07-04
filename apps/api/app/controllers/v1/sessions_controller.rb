# frozen_string_literal: true

module V1
  class SessionsController < ApplicationController
    def create
      credentials = session_params
      user = User.find_by(email: credentials[:email].to_s.strip.downcase)

      if user&.authenticate(credentials[:password].to_s)
        user.ensure_default_workspace!
        render json: { data: issue_api_session(user) }
      else
        render json: {
          error: {
            code: "invalid_credentials",
            message: "Invalid email or password"
          }
        }, status: :unauthorized
      end
    end

    private

    def session_params
      if params.key?(:session)
        params.require(:session).permit(:email, :password)
      else
        params.permit(:email, :password)
      end
    end

  end
end
