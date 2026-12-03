# frozen_string_literal: true

# Configure sensitive parameters which will be filtered from the log file.
Rails.application.config.filter_parameters += %i[
  password
  token
  authorization
  credentials
  api_key
  email
  first_name
  last_name
  custom_fields
  _json
  bounce_classification
  reason
  response
  sg_event_id
  smtp-id
]
