# frozen_string_literal: true

module V1
  class TemplatesController < BaseController
    before_action :set_template, only: %i[show update destroy]
    before_action :ensure_workspace_template, only: %i[update destroy]

    def index
      templates = Template.where(workspace_id: [nil, @workspace.id])
      templates = filter_by_type(templates)
      templates = filter_by_query(templates)
      templates = templates.order(created_at: :desc)

      total = templates.count
      pagination = pagination_params
      templates = templates.limit(pagination[:limit]).offset(pagination[:offset])

      render json: {
        data: templates.map { |template| TemplateSerializer.call(template, include_document: true) },
        meta: {
          total: total,
          page: pagination[:page],
          per_page: pagination[:limit]
        }
      }
    end

    def show
      render json: { data: TemplateSerializer.call(@template, include_document: true) }
    end

    def create
      template = Template.new(template_params.merge(workspace_id: @workspace.id))

      if template.save
        render json: { data: TemplateSerializer.call(template, include_document: true) }, status: :created
      else
        render_validation_errors(template)
      end
    end

    def update
      if @template.update(template_params)
        render json: { data: TemplateSerializer.call(@template, include_document: true) }
      else
        render_validation_errors(@template)
      end
    end

    def destroy
      @template.destroy
      head :no_content
    end

    private

    def set_template
      @template = Template.where(workspace_id: [nil, @workspace.id]).find(params[:id])
    end

    def ensure_workspace_template
      return if @template.workspace_id == @workspace.id

      render_error(code: "forbidden", message: "Template is not editable", status: :forbidden)
    end

    def filter_by_type(scope)
      template_type = params[:type].to_s.strip
      return scope if template_type.empty?

      scope.where(type: template_type)
    end

    def filter_by_query(scope)
      query = params[:q].to_s.strip
      return scope if query.empty?

      sanitized = ActiveRecord::Base.sanitize_sql_like(query)
      scope.where("templates.name ILIKE ? OR templates.category ILIKE ?", "%#{sanitized}%", "%#{sanitized}%")
    end

    def template_params
      permitted = [:type, :category, :name, :thumbnail_url, { document: {} }]
      if params.key?(:template)
        params.require(:template).permit(permitted)
      else
        params.permit(permitted)
      end
    end
  end
end
