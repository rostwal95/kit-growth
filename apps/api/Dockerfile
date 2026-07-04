FROM ruby:4.0.5

WORKDIR /app

# Keep gems outside /app so the development bind mount cannot shadow the
# lockfile-installed bundle. Avoid a shared dependency volume: stale volumes
# make startup order-dependent when the Ruby or lockfile version changes.
ENV BUNDLE_PATH=/bundle \
    BUNDLE_BIN=/bundle/bin \
    GEM_HOME=/bundle \
    PATH="/bundle/bin:${PATH}"

# Install gems (cached if Gemfile doesn't change)
COPY Gemfile Gemfile.lock* ./
RUN gem install bundler -v 4.0.15 --no-document && \
    bundle install

# Copy the app source (will be overridden by bind mount in compose for dev)
COPY . .

EXPOSE 3001

CMD ["bash", "-lc", "bash entrypoint.sh"]
