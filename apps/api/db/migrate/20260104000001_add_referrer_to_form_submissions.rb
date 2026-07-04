# frozen_string_literal: true

class AddReferrerToFormSubmissions < ActiveRecord::Migration[8.1]
  def change
    add_column :form_submissions, :referrer, :text
    add_index :form_submissions, :referrer
  end
end
