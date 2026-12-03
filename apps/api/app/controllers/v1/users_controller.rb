# frozen_string_literal: true

module V1
  class UsersController < ApplicationController
    before_action :authenticate_api_user!, except: :create

    def index
      render json: [user_payload(@current_user)]
    end

    def show
      return render_forbidden unless params[:id].to_s == @current_user.id.to_s

      render json: user_payload(@current_user)
    end

    def create
      user = User.new(user_params)
      created = User.transaction do
        next false unless user.save

        user.ensure_default_workspace!
        true
      end
      if created
        render json: user_payload(user), status: :created
      else
        render json: { errors: user.errors }, status: :unprocessable_content
      end
    rescue ActiveRecord::RecordNotUnique => error
      raise unless PostgresStore::UniqueConstraint.violated?(error, "index_users_on_email")

      user.errors.add(:email, :taken)
      render json: { errors: user.errors }, status: :unprocessable_content
    end

    private

    def render_forbidden
      render json: {
        error: { code: "user_access_denied", message: "You may only access your own user record" }
      }, status: :forbidden
    end

    def user_params
      permitted = params.permit(:email, :name, :password, :password_confirmation)
      if params[:user].present?
        permitted = permitted.merge(
          params.require(:user).permit(:email, :name, :password, :password_confirmation)
        )
      end
      permitted
    end

    def user_payload(user)
      {
        id: user.id,
        email: user.email,
        name: user.name,
        created_at: user.created_at
      }
    end
  end
end
