import re

from drf_spectacular.openapi import AutoSchema
from drf_spectacular.utils import OpenApiParameter, OpenApiTypes


class ForgeFlowAutoSchema(AutoSchema):
    """Keep operation IDs and path parameter types stable for nested DRF actions."""

    def get_operation_id(self):
        operation_id = super().get_operation_id()
        path_parameters = re.findall(r'{([^}]+)}', self.path)
        if not path_parameters:
            return operation_id
        path_signature = self.path.strip('/').removeprefix('api/')
        path_signature = re.sub(r'{([^}]+)}', r'by_\1', path_signature)
        path_signature = re.sub(r'[^a-zA-Z0-9]+', '_', path_signature).strip('_')
        return f"{operation_id}_at_{path_signature}"

    def get_description(self):
        description = super().get_description()
        for broken, replacement in {
            'â€”': '—',
            'â€“': '–',
            'â€˜': '‘',
            'â€™': '’',
            'â€œ': '“',
            'â€�': '”',
        }.items():
            description = description.replace(broken, replacement)
        return description

    def get_override_parameters(self):
        parameters = list(super().get_override_parameters())
        overridden = {
            parameter.name
            for parameter in parameters
            if isinstance(parameter, OpenApiParameter)
            and parameter.location == OpenApiParameter.PATH
        }
        for name in re.findall(r'{([^}]+)}', self.path):
            if name in overridden:
                continue
            parameter_type = OpenApiTypes.STR if name in {'node_id'} else (
                OpenApiTypes.INT if name == 'id' or name.endswith(('_id', '_pk')) else OpenApiTypes.STR
            )
            parameters.append(OpenApiParameter(name, parameter_type, OpenApiParameter.PATH))
        return parameters
