# frozen_string_literal: true

module KitApi
  module EndpointInventory
    VERIFIED_ON = "2026-07-03"
    ENDPOINTS = [
      {
        method: "GET",
        path: "/v4/account",
        contract: "account",
        docs_url: "https://developers.kit.com/api-reference/accounts/get-current-account"
      },
      {
        method: "GET",
        path: "/v4/forms",
        contract: "forms",
        docs_url: "https://developers.kit.com/api-reference/forms/list-forms"
      },
      {
        method: "GET",
        path: "/v4/subscribers",
        contract: "subscribers",
        docs_url: "https://developers.kit.com/api-reference/subscribers/list-subscribers"
      },
      {
        method: "GET",
        path: "/v4/broadcasts",
        contract: "broadcasts",
        docs_url: "https://developers.kit.com/api-reference/broadcasts/list-broadcasts"
      }
    ].freeze
  end
end
