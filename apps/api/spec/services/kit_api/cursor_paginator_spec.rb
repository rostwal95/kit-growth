# frozen_string_literal: true

require "rails_helper"

RSpec.describe KitApi::CursorPaginator do
  it "pages forward and backward with opaque cursors" do
    items = (1..5).to_a
    first = described_class.call(items: items, per_page: 2)
    second = described_class.call(
      items: items,
      per_page: 2,
      after: first.dig(:pagination, :end_cursor)
    )
    previous = described_class.call(
      items: items,
      per_page: 2,
      before: second.dig(:pagination, :start_cursor)
    )

    expect(first.fetch(:items)).to eq([1, 2])
    expect(second.fetch(:items)).to eq([3, 4])
    expect(previous.fetch(:items)).to eq([1, 2])
    expect(second.fetch(:pagination)).to include(has_previous_page: true, has_next_page: true)
  end

  it "rejects mixed, invalid, and oversized pagination input" do
    expect do
      described_class.call(items: [], after: "a", before: "b")
    end.to raise_error(ArgumentError, /either after or before/)
    expect do
      described_class.call(items: [], after: "not-a-cursor")
    end.to raise_error(ArgumentError, "Invalid cursor")
    expect do
      described_class.call(items: [], per_page: 1_001)
    end.to raise_error(ArgumentError, /per_page/)
  end
end
