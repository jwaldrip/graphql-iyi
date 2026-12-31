// The documents relay-compiler reads. Nothing imports this file: the tests import what the
// compiler writes to __generated__/, checked against the schema the server printed.
import { graphql } from "relay-runtime";

graphql`
  query operationsHelloQuery($name: String!) {
    hello(name: $name)
    viewer
  }
`;

graphql`
  query operationsNodeQuery($id: ID!) {
    node(id: $id) {
      ... on Post {
        title
      }
    }
  }
`;

graphql`
  query operationsFeedQuery($count: Int!, $cursor: String) {
    posts(first: $count, after: $cursor) @connection(key: "operations_posts") {
      edges {
        node {
          title
        }
      }
    }
  }
`;

graphql`
  query operationsPartialQuery {
    maybeFail
    hello
  }
`;

graphql`
  query operationsFailQuery {
    fail
  }
`;

graphql`
  fragment operationsSlowFragment on Query {
    slow
  }
`;

graphql`
  query operationsDeferQuery {
    hello
    ...operationsSlowFragment @defer
  }
`;

graphql`
  fragment operationsSummaryFragment on Post {
    summary
  }
`;

graphql`
  query operationsStreamQuery {
    recent @stream(initialCount: 1) {
      title
      ...operationsSummaryFragment @defer
    }
  }
`;

graphql`
  mutation operationsAddPostMutation($input: AddPostInput!) {
    addPost(input: $input) {
      clientMutationId
      post {
        id
        title
      }
    }
  }
`;

graphql`
  mutation operationsUploadMutation($file: Upload!) {
    upload(file: $file) {
      filename
      contentType
      size
      text
    }
  }
`;

graphql`
  subscription operationsCountdownSubscription {
    countdown(from: 2)
  }
`;

graphql`
  subscription operationsPostAddedSubscription($topic: String!) {
    postAdded(topic: $topic) {
      title
    }
  }
`;
