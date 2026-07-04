# frozen_string_literal: true

class SubscriberTag < ApplicationRecord
  belongs_to :subscriber
  belongs_to :tag
end
